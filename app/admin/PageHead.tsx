import Link from "next/link";
import { Ic } from "./icons";

export function PageHead({ title, sub, back, children }: { title: string; sub?: React.ReactNode; back?: { href: string; label: string }; children?: React.ReactNode }) {
  return (
    <>
      {back && <Link href={back.href} className="ad-back"><Ic.left size={16} /> {back.label}</Link>}
      <div className="ad-head">
        <div><h1>{title}</h1>{sub && <p>{sub}</p>}</div>
        {children && <div className="ad-head-actions">{children}</div>}
      </div>
    </>
  );
}
