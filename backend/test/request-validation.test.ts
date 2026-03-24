import request from "supertest";
import { describe, expect, it } from "vitest";

import { app } from "../src/app";

describe("request validation", () => {
  it("rejects process requests without x-user-id", async () => {
    const response = await request(app).post("/api/runs/process").send({
      inputText: "Please review this payroll request.",
      inputType: "text"
    });

    expect(response.status).toBe(400);
    expect(response.body.code).toBe("VALIDATION_ERROR");
    expect(response.body.details.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          path: "x-user-id"
        })
      ])
    );
  });

  it("rejects empty input text before hitting the processing controller", async () => {
    const response = await request(app)
      .post("/api/runs/process")
      .set("x-user-id", "u-analyst-1")
      .send({
        inputText: "   ",
        inputType: "text"
      });

    expect(response.status).toBe(400);
    expect(response.body.code).toBe("VALIDATION_ERROR");
    expect(response.body.details.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          path: "inputText"
        })
      ])
    );
  });
});
