"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { apiRequest } from "../../lib/api";

export default function RegisterPage() {
  const router = useRouter();
  const [displayName,setDisplayName] = useState("");
  const [email,setEmail] = useState("");
  const [password,setPassword] = useState("");
  const [error,setError] = useState("");
  const [busy,setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault(); setError(""); setBusy(true);
    try {
      await apiRequest("/api/v1/auth/register", { method:"POST", headers:{"content-type":"application/json"}, body:JSON.stringify({displayName,email,password}) });
      router.push("/");
    } catch (e) { setError(e instanceof Error ? e.message : "Falha de conexão com a API."); }
    finally { setBusy(false); }
  }
  return <main className="auth-shell"><Link className="brand" href="/"><span className="brand-mark">M</span><span>mediahub<small>STUDIO</small></span></Link><section className="auth-card"><p className="eyebrow">COMECE A ORGANIZAR</p><h1>Crie sua conta</h1><p className="subheading">Seu primeiro workspace será criado automaticamente.</p><form onSubmit={submit}><label>Nome<input autoComplete="name" value={displayName} onChange={e=>setDisplayName(e.target.value)} required maxLength={80}/></label><label>E-mail<input type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} required maxLength={254}/></label><label>Senha<input type="password" autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} required minLength={10} maxLength={128}/><small className="field-help">Use pelo menos 10 caracteres.</small></label>{error&&<p className="form-error" role="alert">{error}</p>}<button className="primary auth-submit" disabled={busy}>{busy?"Criando…":"Criar conta"}</button></form><p className="auth-switch">Já tem conta? <Link href="/login">Entrar</Link></p></section></main>;
}
