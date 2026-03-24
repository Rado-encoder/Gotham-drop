declare namespace Express {
  interface Request {
    requestId: string;
    userIdentity: {
      userId: string | null;
      source: "x-user-id" | "anonymous";
    };
  }
}
