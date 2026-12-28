import type { Metadata } from "next";
import Link from "next/link";

import { AuthCard } from "@/components/auth/auth-card";
import { DiscordButton } from "@/components/auth/discord-button";
import { LoginForm } from "@/components/auth/login-form";
import { FieldSeparator } from "@/components/ui/field";

export const metadata: Metadata = { title: "Log in" };

export default function LoginPage() {
  return (
    <AuthCard title="Log in" description="Pick up where your last battle ended.">
      <DiscordButton />
      <FieldSeparator className="my-4">or</FieldSeparator>
      <LoginForm />
      <p className="mt-6 border-t pt-5 text-center text-muted-foreground">
        New to Inklog?{" "}
        <Link
          href="/signup"
          className="font-semibold text-primary underline-offset-4 hover:underline"
        >
          Sign up
        </Link>
      </p>
    </AuthCard>
  );
}
