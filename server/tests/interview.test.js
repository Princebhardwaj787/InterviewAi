import request from "supertest";
import app from "../src/app.js";
import User from "../src/models/User.js";
import Question from "../src/models/Question.js";

const api = request(app);

describe("Interview", () => {
  let user, token;

  beforeEach(async () => {
    await User.deleteMany({});
    await Question.deleteMany({});

    const u = new User({
      name: "Test User",
      email: "user@example.com",
      password: "password123",
      role: "student",
    });
    await u.save();
    user = u;

    const loginRes = await api.post("/api/auth/login").send({
      email: "user@example.com",
      password: "password123",
    });
    token = loginRes.body.data.token;

    await Question.create({
      text: "What is JavaScript?",
      role: "frontend",
      difficulty: "easy",
      type: "theory",
      topic: "JavaScript",
      idealPoints: ["JS is a programming language"],
      source: "seed",
    });
  });

  it("requires authentication to create interview", async () => {
    const response = await api.post("/api/interviews").send({
      role: "frontend",
      difficulty: "easy",
      count: 3,
    });

    expect(response.status).toBe(401);
  });

  it("rejects invalid role", async () => {
    const response = await api
      .post("/api/interviews")
      .set("Authorization", `Bearer ${token}`)
      .send({
        role: "invalid",
        difficulty: "easy",
        count: 3,
      });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });

  it("rejects invalid count", async () => {
    const response = await api
      .post("/api/interviews")
      .set("Authorization", `Bearer ${token}`)
      .send({
        role: "frontend",
        difficulty: "easy",
        count: 2,
      });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });

  describe("Data isolation", () => {
    let secondUser, secondToken, interviewId;

    beforeEach(async () => {
      const response = await api
        .post("/api/interviews")
        .set("Authorization", `Bearer ${token}`)
        .send({
          role: "frontend",
          difficulty: "easy",
          count: 3,
        });
      interviewId = response.body.data.interview._id;

      const u = new User({
        name: "Other User",
        email: "other@example.com",
        password: "password123",
        role: "student",
      });
      await u.save();
      secondUser = u;

      const loginRes = await api.post("/api/auth/login").send({
        email: "other@example.com",
        password: "password123",
      });
      secondToken = loginRes.body.data.token;
    });

    it("blocks other user from viewing interview", async () => {
      const response = await api
        .get(`/api/interviews/${interviewId}`)
        .set("Authorization", `Bearer ${secondToken}`);

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
    });

    it("blocks other user from saving answers", async () => {
      const response = await api
        .post(`/api/interviews/${interviewId}/answers`)
        .set("Authorization", `Bearer ${secondToken}`)
        .send({
          questionId: "000000000000000000000000",
          answerText: "Trying to tamper with another user's interview",
        });

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
    });

    it("blocks other user from completing interview", async () => {
      const response = await api
        .post(`/api/interviews/${interviewId}/complete`)
        .set("Authorization", `Bearer ${secondToken}`);

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
    });

    it("allows owner to access own interview", async () => {
      const response = await api
        .get(`/api/interviews/${interviewId}`)
        .set("Authorization", `Bearer ${token}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });
  });

  describe("Successful flows", () => {
    let interviewId, questionId;

    beforeEach(async () => {
      const createRes = await api
        .post("/api/interviews")
        .set("Authorization", `Bearer ${token}`)
        .send({
          role: "frontend",
          difficulty: "easy",
          count: 3,
        });
      interviewId = createRes.body.data.interview._id;
      const firstQuestion = createRes.body.data.interview.questions[0];
      questionId =
        typeof firstQuestion === "object" && firstQuestion !== null
          ? firstQuestion._id
          : firstQuestion;
    });

    it("creates interview and returns questions", async () => {
      expect(interviewId).toBeDefined();
      expect(questionId).toBeDefined();
    });

    it("saves answer with evaluation", async () => {
      const response = await api
        .post(`/api/interviews/${interviewId}/answers`)
        .set("Authorization", `Bearer ${token}`)
        .send({
          questionId,
          answerText: "JavaScript is a high-level, interpreted programming language used for web development.",
          timeTaken: 45,
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.answer.evaluation.score).toBeDefined();
      expect(response.body.data.answer.timeTaken).toBe(45);
    });

    it("completes interview and calculates overall score", async () => {
      // Save an answer first so there's a score
      await api
        .post(`/api/interviews/${interviewId}/answers`)
        .set("Authorization", `Bearer ${token}`)
        .send({
          questionId,
          answerText: "JavaScript is a programming language for web development.",
          timeTaken: 30,
        });

      const response = await api
        .post(`/api/interviews/${interviewId}/complete`)
        .set("Authorization", `Bearer ${token}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.interview.status).toBe("completed");
      expect(typeof response.body.data.interview.overallScore).toBe("number");
    });

    it("double completion does not award gamification rewards twice", async () => {
      // Save an answer and complete
      await api
        .post(`/api/interviews/${interviewId}/answers`)
        .set("Authorization", `Bearer ${token}`)
        .send({
          questionId,
          answerText: "JavaScript is a programming language.",
          timeTaken: 30,
        });
      await api
        .post(`/api/interviews/${interviewId}/complete`)
        .set("Authorization", `Bearer ${token}`);

      // Second completion should not award rewards (xpAwarded protection)
      const response = await api
        .post(`/api/interviews/${interviewId}/complete`)
        .set("Authorization", `Bearer ${token}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.gamification).toBeNull();
    });

    it("retrieves interview report with items", async () => {
      // Save an answer and complete
      await api
        .post(`/api/interviews/${interviewId}/answers`)
        .set("Authorization", `Bearer ${token}`)
        .send({
          questionId,
          answerText: "JavaScript is a programming language for web development.",
          timeTaken: 30,
        });
      await api
        .post(`/api/interviews/${interviewId}/complete`)
        .set("Authorization", `Bearer ${token}`);

      const response = await api
        .get(`/api/interviews/${interviewId}/report`)
        .set("Authorization", `Bearer ${token}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.interview.overallScore).toBeDefined();
      expect(Array.isArray(response.body.data.items)).toBe(true);
      expect(response.body.data.items.length).toBeGreaterThan(0);
    });

    describe("Conversation data isolation", () => {
      let conversationId;
      let secondToken;

      beforeEach(async () => {
        // Create a second user for cross-user access tests
        const u = new User({
          name: "Other User",
          email: "other@example.com",
          password: "password123",
          role: "student",
        });
        await u.save();

        const loginRes = await api.post("/api/auth/login").send({
          email: "other@example.com",
          password: "password123",
        });
        secondToken = loginRes.body.data.token;

        // Create a conversation via the conversation endpoint
        // (startConversation creates the interview directly with mode "conversation")
        const convRes = await api
          .post("/api/conversations/start")
          .set("Authorization", `Bearer ${token}`)
          .send({
            role: "frontend",
            difficulty: "easy",
            count: 3,
          });
        conversationId = convRes.body.data.conversation._id;
      });

      it("blocks other user from ending conversation", async () => {
        const response = await api
          .post(`/api/conversations/${conversationId}/end`)
          .set("Authorization", `Bearer ${secondToken}`);

        expect(response.status).toBe(403);
        expect(response.body.success).toBe(false);
      });

      it("blocks other user from sending message", async () => {
        const response = await api
          .post(`/api/conversations/${conversationId}/message`)
          .set("Authorization", `Bearer ${secondToken}`)
          .send({ message: "Trying to tamper with another user's conversation" });

        expect(response.status).toBe(403);
        expect(response.body.success).toBe(false);
      });
    });
  });
});