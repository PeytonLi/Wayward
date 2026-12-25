import { clientId as id } from "../src/provider";
import type { AuthConfig } from "convex/server";
const jwks = "https://api.workos.com/sso/jwks/" + id;
export default {
  providers: id
    ? [
        {
          type: "customJwt",
          issuer: "https://api.workos.com/",
          algorithm: "RS256",
          jwks,
          applicationID: id,
        },
        {
          type: "customJwt",
          issuer: "https://api.workos.com/user_management/" + id,
          algorithm: "RS256",
          jwks,
        },
      ]
    : [],
} satisfies AuthConfig;
