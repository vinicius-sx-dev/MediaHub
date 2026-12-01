"use client";

import Link from "next/link";
import { ChangeEvent, useEffect, useState } from "react";
import { UploadCloud, Video } from "lucide-react";
import { apiRequest, ApiError } from "../../lib/api";

const api = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
type Workspace = { id: string; name: string; role: string };
type Asset = { id: string; originalName: string; sizeBytes: string; durationMs: number|null; width: number|null; height: number|null; status: string };
const statusLabel: Record<string,string> = { upload_pending:"Aguardando envio", processing:"Verificando vídeo", ready:"Pronto", failed:"Falha na validação" };

export default function LibraryPage() {
  const [loadState,setLoadState] = useState<"loading"|"unauthenticated"|"no-workspace"|"error"|"ready">("loading");
  const [loadError,setLoadError] = useState("");
  const [workspace,setWorkspace] = useState<Workspace|null>(null);
  const [assets,setAssets] = useState<Asset[]>([]);
  const [file,setFile] = useState<File|null>(null);
  const [message,setMessage] = useState("");
  const [busy,setBusy] = useState(false);
  useEffect(()=>{ void load(); },[]);
  async function load() {
    setLoadState("loading");
    try {
      const body = await apiRequest<{workspaces: Workspace[]}>("/api/v1/auth/me");
      const selected = body.workspaces?.[0];
      if (!selected) { setLoadState("no-workspace"); return; }
      const result = await apiRequest<{items: Asset[]}>(`/api/v1/workspaces/${selected.id}/media`);
      setWorkspace(selected); setAssets(result.items); setLoadState("ready");
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) { setLoadState("unauthenticated"); }
      else { setLoadError(error instanceof Error ? error.message : "Não foi possível carregar a biblioteca."); setLoadState("error"); }
    }
  }
  function selectFile(event: ChangeEvent<HTMLInputElement>) { setFile(event.target.files?.[0] ?? null); setMessage(""); }
  async function upload() {
    if (!file || !workspace) return;
    setBusy(true); setMessage("Preparando envio…");
    try {
      const contentType = file.type || (file.name.toLowerCase().endsWith(".mov") ? "video/quicktime" : "video/mp4");
      const intentResponse = await fetch(`${api}/api/v1/workspaces/${workspace.id}/media/upload-intents`, {
        method:"POST",credentials:"include",headers:{"content-type":"application/json"},
        body:JSON.stringify({fileName:file.name,contentType,sizeBytes:file.size}),
      });
      const intent = await intentResponse.json();
      if (!intentResponse.ok) throw new Error(intent.message ?? "Não foi possível preparar o upload.");
      const put = await fetch(intent.uploadUrl,{method:"PUT",headers:intent.requiredHeaders,body:file});
      if (!put.ok) throw new Error("O armazenamento recusou o arquivo. Confira a configuração CORS do bucket.");
      const complete = await fetch(`${api}/api/v1/workspaces/${workspace.id}/media/${intent.assetId}/complete`,{method:"POST",credentials:"include",headers:{"content-type":"application/json"},body:"{}"});
      const job = await complete.json();
      if (!complete.ok) throw new Error(job.message ?? "Não foi possível validar o arquivo enviado.");
      setMessage("Upload recebido. Verificando formato e metadados…");
      for (let attempt=0;attempt<30;attempt++) {
        await new Promise(resolve=>setTimeout(resolve,2000));
        const response = await fetch(`${api}/api/v1/workspaces/${workspace.id}/media`,{credentials:"include"});
        if (!response.ok) break;
        const list: Asset[] = (await response.json()).items;
        setAssets(list);
        const current = list.find(item=>item.id===intent.assetId);
        if (current?.status==="ready") { setMessage("Vídeo validado e salvo na biblioteca."); setFile(null); return; }
        if (current?.status==="failed") { setMessage("O arquivo não passou na validação de vídeo. Confira o formato e tente novamente."); return; }
      }
      setMessage("O processamento continua em segundo plano. Atualize a página para ver o status.");
    } catch(error) {
      setMessage(error instanceof TypeError ? "Falha de conexão com a API ou com o armazenamento. Confira os serviços e tente novamente." : error instanceof Error ? error.message : "Não foi possível concluir o envio.");
    } finally { setBusy(false); }
  }
  if (loadState === "loading") return <main className="library-page"><p role="status">Carregando biblioteca…</p></main>;
  if (loadState === "error") return <main className="library-page"><Link href="/">← Visão geral</Link><h1>Biblioteca indisponível</h1><p role="alert">{loadError}</p><button onClick={() => void load()}>Tentar novamente</button></main>;
  if (loadState === "no-workspace") return <main className="library-page"><Link href="/">← Visão geral</Link><h1>Biblioteca de mídia</h1><p>Sua conta não possui workspace disponível.</p></main>;
  if (!workspace) return <main className="library-page"><Link href="/" className="back-link">← Visão geral</Link><h1>Biblioteca de mídia</h1><p>Entre na sua conta para enviar e organizar vídeos.</p><Link className="primary link-button" href="/login">Entrar</Link></main>;
  return <main className="library-page"><Link href="/" className="back-link">← Visão geral</Link><div className="library-heading"><div><p className="eyebrow">WORKSPACE · {workspace.name.toUpperCase()}</p><h1>Biblioteca de mídia</h1><p className="subheading">Envie um original. O arquivo ficará privado e será inspecionado antes de poder ser usado.</p></div></div><section className="upload-card"><div className="upload-icon"><UploadCloud size={22}/></div><div><h2>Adicionar vídeo</h2><p>MP4, MOV, WebM, MKV ou AVI · máximo de 500 MiB</p></div><label className="file-picker">{file?file.name:"Escolher arquivo"}<input type="file" accept="video/mp4,video/quicktime,video/webm,video/x-matroska,video/x-msvideo,.mkv,.avi" onChange={selectFile}/></label><button className="primary" disabled={!file||busy} onClick={()=>void upload()}>{busy?"Enviando…":"Enviar vídeo"}</button>{message&&<p className="upload-message" role="status">{message}</p>}</section><section className="asset-section"><h2>Arquivos</h2>{assets.length===0?<p className="empty-library">Seus vídeos aparecerão aqui após o primeiro envio.</p>:assets.map(asset=><article className="asset-row" key={asset.id}><span className="asset-icon"><Video size={18}/></span><div className="asset-info"><b>{asset.originalName}</b><small>{asset.width&&asset.height?`${asset.width}×${asset.height} · `:""}{(Number(asset.sizeBytes)/1024/1024).toFixed(1)} MiB</small></div><span className={asset.status==="ready"?"asset-status ready":"asset-status"}>{statusLabel[asset.status]??asset.status}</span></article>)}</section></main>;
}
