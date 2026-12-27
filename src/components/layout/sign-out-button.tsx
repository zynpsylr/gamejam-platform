"use client";

import { LogOut } from "lucide-react";
import { signOutToLogin } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";

export function SignOutButton({ className }: { className?: string }) {
  return (
    <Button
      variant="ghost"
      className={className}
      onClick={() => signOutToLogin()}
    >
      <LogOut /> Çıkış yap
    </Button>
  );
}
