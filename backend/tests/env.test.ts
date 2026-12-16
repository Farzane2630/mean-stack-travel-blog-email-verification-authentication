import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { loadConfig } from "../src/config/env.js";

describe("loadConfig environment resolution", () => {
  it("derives distinct access and refresh secrets from JWT_SECRET and merges CLIENT_URL", () => {
    const cfg = loadConfig({
      NODE_ENV: "production",
      REQUIRE_DB: "true",
      MONGO_URI: "mongodb://localhost:27017/travelhub",
      JWT_SECRET: "sample-legacy-secret-value-for-testing-only",
      CLIENT_URL: "https://travelhub-liart.vercel.app",
      CORS_ORIGINS: "http://localhost:3000",
    });

    assert.equal(cfg.jwtAccessSecret.length, 64);
    assert.equal(cfg.jwtRefreshSecret.length, 64);
    assert.notEqual(cfg.jwtAccessSecret, cfg.jwtRefreshSecret);
    assert.deepEqual(cfg.corsOrigins, [
      "http://localhost:3000",
      "https://travelhub-liart.vercel.app",
    ]);
  });

  it("fails fast when REQUIRE_DB=true without MONGO_URI or secrets in production", () => {
    assert.throws(() =>
      loadConfig({
        NODE_ENV: "production",
        REQUIRE_DB: "true",
      })
    );

    assert.throws(() =>
      loadConfig({
        NODE_ENV: "production",
        REQUIRE_DB: "true",
        MONGO_URI: "mongodb://localhost:27017/travelhub",
      })
    );
  });

  it("handles uppercase REQUIRE_DB and NODE_ENV values cleanly", () => {
    const cfg = loadConfig({
      NODE_ENV: "PRODUCTION",
      REQUIRE_DB: "TRUE",
      MONGO_URI: "mongodb://localhost:27017/travelhub",
      JWT_SECRET: "another-sample-secret-for-uppercase-test",
    });
    assert.equal(cfg.nodeEnv, "production");
    assert.equal(cfg.requireDb, true);
  });
});
