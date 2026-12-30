import { describe, expect, it, vi } from "vitest";
import { createProblemStartAuthActions } from "./problemStartAuth";

const createActions = (overrides: Record<string, unknown> = {}) => {
  const navigate = vi.fn();
  const close = vi.fn();
  const login = vi.fn(async () => undefined);
  const signup = vi.fn(async () => undefined);
  const actions = createProblemStartAuthActions({
    returnTo: "/playground/problem-123",
    navigate,
    close,
    login,
    signup,
    ...overrides,
  } as Parameters<typeof createProblemStartAuthActions>[0]);
  return { actions, navigate, close, login, signup };
};

describe("problem start authentication return path", () => {
  it("opens the selected challenge after a successful login", async () => {
    const { actions, navigate, login } = createActions();
    await actions.onLogin("user@example.com", "password");
    expect(login).toHaveBeenCalledWith("user@example.com", "password");
    expect(navigate).toHaveBeenCalledWith("/playground/problem-123");
  });

  it("does not navigate when login fails", async () => {
    const failure = new Error("Login failed");
    const { actions, navigate } = createActions({
      login: vi.fn(async () => {
        throw failure;
      }),
    });
    await expect(actions.onLogin("user@example.com", "bad-password")).rejects.toBe(
      failure,
    );
    expect(navigate).not.toHaveBeenCalled();
  });

  it("closes on cancel without opening a challenge", () => {
    const { actions, navigate, close } = createActions();
    actions.onCancel();
    expect(close).toHaveBeenCalledOnce();
    expect(navigate).not.toHaveBeenCalled();
  });

  it("passes the selected challenge to signup verification and Google OAuth", async () => {
    const { actions, signup } = createActions();
    await actions.onSignup("user@example.com", "password", "User");
    expect(signup).toHaveBeenCalledWith("user@example.com", "password", "User", {
      verificationReturnUrl: "/playground/problem-123",
    });
    expect(actions.signupContext).toEqual({
      verificationReturnUrl: "/playground/problem-123",
    });
    expect(actions.googleReturnTo).toBe("/playground/problem-123");
  });
});
