// Clerk JWT template "convex" must be created in Ash's Clerk dashboard.
// Set CLERK_JWT_ISSUER_DOMAIN in Convex env to the Clerk Frontend API URL.
const authConfig = {
  providers: [
    {
      domain: process.env.CLERK_JWT_ISSUER_DOMAIN,
      applicationID: "convex",
    },
  ],
};
export default authConfig;
