import { CircleUser } from "lucide-react";
import { useState } from "react";
import { accountInitials } from "@/lib/greeting";

export function AccountAvatar({ name, email, photo }: { name: string; email: string; photo: string }) {
  const [broken, setBroken] = useState(false);
  const letters = accountInitials(name, email);
  if (photo && !broken) {
    return <img src={photo} alt="" className="size-9 rounded-full object-cover" onError={() => setBroken(true)} />;
  }
  return (
    <span aria-hidden className="flex size-9 items-center justify-center rounded-full bg-gold-soft text-xs font-semibold tracking-wide text-gold">
      {letters || <CircleUser className="size-4" />}
    </span>
  );
}
