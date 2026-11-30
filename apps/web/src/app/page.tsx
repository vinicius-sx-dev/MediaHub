"use client";

import { useEffect, useState } from "react";
import { Activity, CalendarDays, Clapperboard, FolderOpen, Gauge, Lightbulb, Settings2, ShieldCheck, UploadCloud, Youtube, Instagram, Music2 } from "lucide-react";

type Platform = { status: string; reason: string };
type Status = { mode: "demo" | "live"; livePublishingEnabled: boolean; integrations: Record<string, Platform> };
const api = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

const nav = [
  ["Visão geral", Gauge, "/"], ["Publicações", Clapperboard, "/publications"], ["Calendário", CalendarDays, "/calendar"],
  ["Biblioteca", FolderOpen, "/library"], ["Analytics", Activity, "/analytics"], ["Insights", Lightbulb, "/insights"],
] as const;

export default function Home() {
  const [status, setStatus] = useState<Status | null>(null);
  useEffect(() => {
    fetch(`${api}/api/v1/status`).then(r => r.ok ? r.json() : Promise.reject())
      .then(setStatus).catch(() => setStatus({ mode: "demo", livePublishingEnabled: false, integrations: {} }));
  }, []);
  const demo = status?.mode !== "live";

  return <main className="shell">
    <aside className="sidebar">
      <a className="brand" href="#"><span className="brand-mark">M</span><span>mediahub<small>STUDIO</small></span></a>
      <div className="workspace"><span className="avatar">V</span><span><b>Meu workspace</b><small>Plano de demonstração</small></span><span className="chevron">⌄</span></div>
      <p className="section-label">MENU</p>
      <nav>{nav.map(([label, Icon, href], i) => <a className={i === 0 ? "nav-item active" : "nav-item"} key={label} href={href}><Icon size={18}/>{label}{label === "Publicações" && <span className="count">0</span>}</a>)}</nav>
      <p className="section-label lower">CANAIS CONECTADOS</p>
      <div className="channel"><Youtube size={17} color="#ff4848"/> YouTube <span className="disconnected">desconectado</span></div>
      <div className="channel"><Instagram size={17} color="#d34e9a"/> Instagram <span className="disconnected">desconectado</span></div>
      <div className="channel"><Music2 size={17}/> TikTok <span className="disconnected">desconectado</span></div>
      <div className="sidebar-bottom"><a className="nav-item" href="#"><Settings2 size={18}/> Configurações</a><div className="user-card"><span className="avatar">VS</span><span><b>Vinícius</b><small>Administrador</small></span><span className="chevron">···</span></div></div>
    </aside>
    <section className="content">
      <header className="topbar"><div className="crumb">Meu workspace <span>/</span> Visão geral</div><div className="top-actions"><span className={demo ? "mode-pill demo" : "mode-pill live"}><i/> {demo ? "Modo demonstração" : "Modo real"}</span><button className="icon-button" aria-label="Configurações"><Settings2 size={18}/></button></div></header>
      <div className="page">
        <div className="heading"><div><p className="eyebrow">SEGUNDA-FEIRA, 30 DE NOVEMBRO</p><h1>Visão geral</h1><p className="subheading">Acompanhe seus conteúdos e planeje o que vem a seguir.</p></div><a className="primary new-content" href="/library"><UploadCloud size={17}/> Novo conteúdo</a></div>
        {demo && <div className="notice"><ShieldCheck size={18}/><div><b>Ambiente de demonstração</b><span>Nenhuma rede social está conectada. Os dados desta tela são exemplos sintéticos e não representam métricas reais.</span></div><button>Configurar integrações <span>→</span></button></div>}
        <div className="section-heading"><div><h2>Resumo do período</h2><p>Últimos 30 dias <span>·</span> Todas as plataformas</p></div><button className="filter">Últimos 30 dias <span>⌄</span></button></div>
        <div className="metrics">
          <Metric label="Visualizações" value="—" note="Sem dados disponíveis" />
          <Metric label="Engajamento" value="—" note="Conecte uma conta para começar" />
          <Metric label="Publicações" value="0" note="Neste período" />
          <Metric label="Tempo assistido" value="—" note="Métrica indisponível" />
        </div>
        <div className="grid">
          <article className="panel chart-panel"><div className="panel-heading"><div><h3>Desempenho ao longo do tempo</h3><p>Visualizações e interações</p></div><button className="filter small">Visualizações <span>⌄</span></button></div><div className="empty-chart"><div className="chart-lines"><span/><span/><span/><span/></div><div className="empty-content"><span className="empty-icon"><Activity size={20}/></span><b>Ainda sem dados de desempenho</b><p>Conecte um canal e publique seu primeiro conteúdo para acompanhar as métricas aqui.</p></div><div className="days"><span>01 nov</span><span>08 nov</span><span>15 nov</span><span>22 nov</span><span>30 nov</span></div></div></article>
          <article className="panel"><div className="panel-heading"><div><h3>Contas conectadas</h3><p>Integrações do workspace</p></div><button className="text-button">Gerenciar</button></div><Platform name="YouTube" detail="Vídeos e Shorts" Icon={Youtube} color="#ff4848"/><Platform name="Instagram" detail="Reels" Icon={Instagram} color="#d34e9a"/><Platform name="TikTok" detail="Vídeos curtos" Icon={Music2} color="#17191e"/><button className="connect">Conectar uma plataforma <span>→</span></button></article>
        </div>
        <div className="grid second-row">
          <article className="panel"><div className="panel-heading"><div><h3>Próximas publicações</h3><p>Conteúdos agendados</p></div><a className="text-button" href="#">Ver calendário →</a></div><div className="empty-row"><CalendarDays size={19}/><span>Nenhuma publicação agendada.</span></div></article>
          <article className="panel"><div className="panel-heading"><div><h3>Comece por aqui</h3><p>Prepare seu primeiro fluxo de publicação</p></div></div><div className="steps"><Step n="1" title="Conecte uma plataforma" detail="Autorize o acesso às suas contas."/><Step n="2" title="Adicione um vídeo" detail="Envie um arquivo para sua biblioteca."/><Step n="3" title="Prepare e agende" detail="Revise cada versão antes de publicar."/></div></article>
        </div>
        <footer>MediaHub <span>·</span> Central de conteúdo para criadores</footer>
      </div>
    </section>
  </main>;
}

function Metric({ label, value, note }: { label: string; value: string; note: string }) {
  return <article className="metric-card"><div><span>{label}</span><span className="metric-menu">···</span></div><strong>{value}</strong><small>{note}</small></article>;
}
function Platform({ name, detail, Icon, color }: { name: string; detail: string; Icon: typeof Youtube; color: string }) {
  return <div className="platform-row"><span className="platform-icon" style={{ color }}><Icon size={19}/></span><span className="platform-copy"><b>{name}</b><small>{detail}</small></span><span className="state"><i/> Desconectada</span></div>;
}
function Step({ n, title, detail }: { n: string; title: string; detail: string }) {
  return <div className="step"><span>{n}</span><div><b>{title}</b><small>{detail}</small></div><span className="step-arrow">→</span></div>;
}
