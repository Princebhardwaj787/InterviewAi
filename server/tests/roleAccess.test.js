import request from "supertest";
import app from "../src/app.js";
import User from "../src/models/User.js";

const api = request(app);

describe("Role-based access", () => {
  beforeEach(async () => {
    await User.deleteMany({});
  });

  it("admin can access admin stats", async () => {
    const admin = new User({
      name: "Admin",
      email: "admin@example.com",
      password: "password123",
      role: "admin",
    });
    await admin.save();

    const loginRes = await api.post("/api/auth/login").send({
      email: "admin@example.com",
      password: "password123",
    });
    const token = loginRes.body.data.token;

    const response = await api
      .get("/api/admin/stats")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
  });

  it("student cannot access admin stats", async () => {
    const student = new User({
      name: "Student",
      email: "student@example.com",
      password: "password123",
      role: "student",
    });
    await student.save();

    const loginRes = await api.post("/api/auth/login").send({
      email: "student@example.com",
      password: "password123",
    });
    const token = loginRes.body.data.token;

    const response = await api
      .get("/api/admin/stats")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(403);
  });

  it("unauthenticated request returns 401", async () => {
    const response = await api.get("/api/admin/stats");

    expect(response.status).toBe(401);
  });
});