"use client";

import { useState } from "react";
import { LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { startGoogleSignIn } from "@/lib/use-session";

export function AdminSignIn() {
  const [loggingIn, setLoggingIn] = useState(false);

  function logIn() {
    setLoggingIn(true);
    startGoogleSignIn("admin");
  }

  return <Dialog>
    <DialogTrigger asChild><button className="privacy-link"><LockKeyhole size={13} aria-hidden="true" /> Administration</button></DialogTrigger>
    <DialogContent className="auth-dialog">
      <DialogHeader><DialogTitle>Administration</DialogTitle><DialogDescription>Connectez-vous avec le compte Google autorisé à gérer ce carnet.</DialogDescription></DialogHeader>
      <DialogFooter><Button type="button" onClick={logIn} disabled={loggingIn}>{loggingIn ? "Connexion…" : "Continuer avec Google"}</Button></DialogFooter>
    </DialogContent>
  </Dialog>;
}
