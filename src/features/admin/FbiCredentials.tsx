"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { FormSheet } from "@/components/ui/FormSheet";
import { Notice } from "@/components/ui/Notice";
import { RowLine } from "@/components/ui/RowLine";
import { browserApi } from "@/lib/api/browserClient";

/**
 * Identifiants FBI du club : envoyés directement à ball-manager-back en HTTPS, jamais gardés ni journalisés côté site. Le
 * mot de passe enregistré n'est jamais relu : vide, il ne change pas. `username` absent : première connexion.
 */
export function FbiCredentials({ clubId, configured, username }: { clubId: string; configured: boolean; username: string | null }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  return (
    <div className="flex flex-col gap-3">
      {saved ? (
        <Notice tone="success" title="Identifiants enregistrés" live>
          Redémarrez le programme de l&apos;ordinateur du club pour qu&apos;il les utilise.
        </Notice>
      ) : null}
      {configured ? (
        <ul className="surface-card px-5 sm:px-6">
          <RowLine icon={<KeyRound />} title="Identifiants FBI" detail={username ? `${username}, mot de passe enregistré` : "Mot de passe enregistré"} onOpen={() => setOpen(true)} />
        </ul>
      ) : (
        <Button variant="primary" size="lg" className="sm:self-start" onClick={() => setOpen(true)}>
          Connecter FBI
        </Button>
      )}
      {open ? (
        <CredentialsSheet
          clubId={clubId}
          configured={configured}
          initial={username ?? ""}
          onClose={() => setOpen(false)}
          onSaved={() => {
            setOpen(false);
            setSaved(true);
            router.refresh();
          }}
        />
      ) : null}
    </div>
  );
}

function CredentialsSheet({ clubId, configured, initial, onClose, onSaved }: { clubId: string; configured: boolean; initial: string; onClose: () => void; onSaved: () => void }) {
  const [start] = useState(initial);
  const [username, setUsername] = useState(initial);
  const [password, setPassword] = useState("");
  return (
    <FormSheet
      title="Identifiants FBI"
      description="Jamais partagés avec un autre club"
      dirty={username.trim() !== start || password !== ""}
      problem={() => (!username.trim() ? "L'identifiant est requis." : !configured && !password ? "Le mot de passe est requis." : null)}
      onSave={async () => {
        await browserApi.integrations.saveFbi(clubId, { username: username.trim(), password: password || undefined });
        onSaved();
      }}
      onClose={onClose}
    >
      <Field label="Identifiant FBI" required>
        {(props) => <Input {...props} type="text" autoComplete="off" autoCapitalize="none" spellCheck={false} value={username} onChange={(e) => setUsername(e.target.value)} />}
      </Field>
      <Field label="Mot de passe FBI" hint={configured ? "Laissez vide pour garder celui enregistré. Jamais réaffiché, chiffré." : "Jamais réaffiché, chiffré."}>
        {(props) => <Input {...props} type="password" autoComplete="off" value={password} onChange={(e) => setPassword(e.target.value)} />}
      </Field>
    </FormSheet>
  );
}
