import { useLocalSearchParams } from "expo-router";
import { SignInScreen } from "@/features/auth/SignInScreen";
import { ServerAddress } from "@/features/server/ServerAddress";
import { useServer } from "@/lib/server";
import { landOn } from "@/ui/navigation";

/**
 * Sign in: the first screen (the team, Criar conta, the e-mail and the providers' marks), the e-mail, the password and
 * the name on one screen. Come with an e-mail (an invitation's link, "Already have an account? Sign in", a request that
 * ended), it opens on that e-mail, looked up at once, straight to the password. No server chosen yet (the app has no
 * default one): its address first, typed or scanned.
 */
export default function SignIn() {
  const server = useServer();
  const params = useLocalSearchParams<{ email?: string }>();
  if (!server) return <ServerAddress onDone={() => landOn("/sign-in")} />;
  if (typeof params.email === "string") return <SignInScreen start="in" email={params.email} />;
  return <SignInScreen />;
}
