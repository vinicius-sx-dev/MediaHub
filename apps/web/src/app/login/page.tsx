"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

const api = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
export default function LoginPage() {
  const router = useRouter();
  const [email,setEmail] = useState("");
  const [password,setPassword] = useState("");
  const [error,setError] = useState("");
  const [busy,setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault(); setError(""); setBusy(true);
    try {
      const response = await fetch(`${api}/api/v1/auth/login`, { method:"POST", credentials:"include", headers:{"content-type":"application/json"}, body:JSON.stringify({email,password}) });
      const body = await response.json().catch(()=>({}));
      if (!response.ok) throw new Error(body.message ?? "Não foi possível entrar.");
      router.push("/");
    } catch (e) { setError(e instanceof Error ? e.message : "Falha de conexão com a API."); }
    finally { setBusy(false); }
  }
  return <main className="auth-shell"><Link className="brand" href="/"><span className="brand-mark">M</span><span>mediahub<small>STUDIO</small></span></Link><section className="auth-card"><p className="eyebrow">BEM-VINDO DE VOLTA</p><h1>Entre no MediaHub</h1><p className="subheading">Organize seus conteúdos em um só lugar.</p><form onSubmit={submit}><label>E-mail<input type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} required maxLength={254}/></label><label>Senha<input type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} required maxLength={128}/></label>{error&&<p className="form-error" role="alert">{error}</p>}<button className="primary auth-submit" disabled={busy}>{busy?"Entrando…":"Entrar"}</button></form><p className="auth-switch">Ainda não tem conta? <Link href="/register">Criar conta</Link></p></section></main>;
}
