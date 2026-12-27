import request from "supertest";
import app from "../src/app.js";
import User from "../src/models/User.js";

const api = request(app);

describe("Auth", () => {
  beforeEach(async () => {
    await User.deleteMany({});
  });

  it("registers a new user", async () => {
    const response = await api.post("/api/auth/register").send({
      name: "Test User",
      email: "test@example.com",
      password: "password123",
    });

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.data.token).toBeDefined();
    expect(response.body.data.user.email).toBe("test@example.com");
  });

  it("rejects duplicate email", async () => {
    await User.create({ name: "Existing", email: "dup@example.com", password: "password123" });

    const response = await api.post("/api/auth/register").send({
      name: "Test User",
      email: "dup@example.com",
      password: "password123",
    });

    expect(response.status).toBe(409);
    expect(response.body.success).toBe(false);
  });

  it("logs in with valid credentials", async () => {
    await User.create({ name: "User", email: "login@example.com", password: "password123" });

    const response = await api.post("/api/auth/login").send({
      email: "login@example.com",
      password: "password123",
    });

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.token).toBeDefined();
  });

  it("rejects invalid credentials", async () => {
    await User.create({ name: "User", email: "bad@example.com", password: "password123" });

    const response = await api.post("/api/auth/login").send({
      email: "bad@example.com",
      password: "wrongpassword",
    });

    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
  });

  it("blocks deactivated user login", async () => {
    const user = new User({
      name: "Deactivated",
      email: "deact@example.com",
      password: "password123",
      isActive: false,
    });
    await user.save();

    const response = await api.post("/api/auth/login").send({
      email: "deact@example.com",
      password: "password123",
    });

    expect(response.status).toBe(403);
    expect(response.body.success).toBe(false);
  });
});