"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiRequest, ApiError } from "../lib/api";

type Workspace = { id: string; name: string; role: string };
type Session = { user: { id: string; displayName: string }; workspaces: Workspace[] };
type Status = { mode: string; livePublishingEnabled: boolean };

export default function Home() {
  const [session, setSession] = useState<Session | null>(null);
  const [status, setStatus] = useState<Status | null>(null);
  const [state, setState] = useState<"loading" | "login" | "ready" | "error">("loading");
  const [error, setError] = useState("");
  async function load() {
    setState("loading");
    try {
      const [current, service] = await Promise.all([
        apiRequest<Session>("/api/v1/auth/me"), apiRequest<Status>("/api/v1/status"),
      ]);
      setSession(current); setStatus(service); setState("ready");
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) setState("login");
      else { setError(err instanceof Error ? err.message : "Não foi possível carregar a página."); setState("error"); }
    }
  }
  useEffect(() => { void load(); }, []);
  async function logout() {
    try { await apiRequest("/api/v1/auth/logout", { method: "POST" }); setSession(null); setState("login"); }
    catch (err) { setError(err instanceof Error ? err.message : "Não foi possível sair."); }
  }
  return <main className="library-page">
    <Link className="brand" href="/"><span className="brand-mark">M</span><span>mediahub<small>STUDIO</small></span></Link>
    <h1>Visão geral</h1>
    {state === "loading" && <p role="status">Carregando…</p>}
    {state === "error" && <><p role="alert">{error}</p><button onClick={() => void load()}>Tentar novamente</button></>}
    {state === "login" && <><p>Entre para acessar seu workspace e sua biblioteca.</p><Link className="primary link-button" href="/login">Entrar</Link> <Link href="/register">Criar conta</Link></>}
    {state === "ready" && session && <>
      <p>Olá, {session.user.displayName}.</p>
      {error && <p role="alert">{error}</p>}
      <button onClick={() => void logout()}>Sair</button>
      <h2>Workspaces</h2>
      {session.workspaces.length ? <ul>{session.workspaces.map(w => <li key={w.id}>{w.name} · {w.role}</li>)}</ul> : <p>Nenhum workspace disponível.</p>}
      <p>A biblioteca usa atualmente o primeiro workspace da lista.</p>
      <Link className="primary link-button" href="/library">Abrir biblioteca</Link>
      <h2>Integrações e métricas</h2>
      <p>As integrações sociais ainda não estão disponíveis. Métricas sociais não foram coletadas.</p>
      <p>Modo configurado: {status?.mode === "live" ? "real" : "demonstração"}. Publicação externa: {status?.livePublishingEnabled ? "habilitada na configuração; integração não implementada" : "desabilitada"}.</p>
      <p>Editor, calendário, analytics e agendamento automático ainda estão em desenvolvimento.</p>
    </>}
  </main>;
}
