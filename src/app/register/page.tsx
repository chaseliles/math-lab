import Link from "next/link";
import { AuthChrome } from "@/components/layout/AuthChrome";
import { RegisterForm } from "./RegisterForm";

export default function RegisterPage() {
  return (
    <AuthChrome
      title="Create"
      accent="a coach account"
      subtitle="Start a lab for your team. You’ll add students after you sign in."
      footer={
        <>
          Already have an account?{" "}
          <Link
            href="/login"
            className="text-[#c8c9ce] hover:text-white"
          >
            Log in
          </Link>
        </>
      }
    >
      <RegisterForm />
    </AuthChrome>
  );
}
