import { SignIn } from "@clerk/nextjs";
import { clerkConfigured } from "@/lib/config";
import { ErrorState } from "@/components/states";

export default function SignInPage() {
  if (!clerkConfigured) return <ErrorState message="Clerk is not configured yet. Add NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY and CLERK_SECRET_KEY to .env.local (see README)." />;
  return <div className="flex justify-center"><SignIn /></div>;
}
