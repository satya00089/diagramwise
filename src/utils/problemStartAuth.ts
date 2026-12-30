type SignupContext = { verificationReturnUrl?: string };

interface ProblemStartAuthDependencies {
  returnTo?: string;
  login: (email: string, password: string) => Promise<void>;
  signup: (
    email: string,
    password: string,
    name?: string,
    context?: SignupContext,
  ) => Promise<void>;
  navigate: (path: string) => void;
  close: () => void;
}

/** Preserve the selected challenge across the authentication choices. */
export const createProblemStartAuthActions = ({
  returnTo,
  login,
  signup,
  navigate,
  close,
}: ProblemStartAuthDependencies) => ({
  async onLogin(email: string, password: string) {
    await login(email, password);
    if (returnTo) navigate(returnTo);
  },
  onSignup(
    email: string,
    password: string,
    name?: string,
    context?: SignupContext,
  ) {
    const verificationReturnUrl = context?.verificationReturnUrl ?? returnTo;
    return signup(email, password, name, { verificationReturnUrl });
  },
  onCancel() {
    close();
  },
  signupContext: returnTo ? { verificationReturnUrl: returnTo } : undefined,
  googleReturnTo: returnTo,
});
