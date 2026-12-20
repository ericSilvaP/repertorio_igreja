"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { jsPDF } from "jspdf";
import { Ministerio, Musica, Perfil, TONS, normalizar, supabase, supabaseConfigurado, urlYoutubeValida, youtubeEmbed } from "@/lib";

type Tela = "lista" | "detalhe" | "formulario" | "login" | "ministerios";
type Campos = Omit<Musica, "id" | "created_at" | "updated_at" | "ministerio">;
type PerfilDeLogin = { login: string; nome: string; ordem: number };
const vazio: Campos = { titulo: "", artista: "", ministerio_id: "", tom_original: "C", tom_modificado: null, video_url: null, letra: "", informacoes_adicionais: null };

export function Catalogo() {
  const [ministerios, setMinisterios] = useState<Ministerio[]>([]);
  const [perfisLogin, setPerfisLogin] = useState<PerfilDeLogin[]>([]);
  const [musicas, setMusicas] = useState<Musica[]>([]);
  const [tela, setTela] = useState<Tela>("lista");
  const [selecionada, setSelecionada] = useState<Musica | null>(null);
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState("todos");
  const [pagina, setPagina] = useState(1);
  const [perfil, setPerfil] = useState<Perfil | null>(null);
  const [campos, setCampos] = useState<Campos>(vazio);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [carregando, setCarregando] = useState(true);

  async function carregar() {
    if (!supabase) { setCarregando(false); return; }
    setCarregando(true);
    const [{ data: listaMinisterios, error: erroMinisterios }, { data: listaMusicas, error: erroMusicas }, { data: listaPerfis }, { data: sessao }] = await Promise.all([
      supabase.from("ministerios").select("*").order("ordem"),
      supabase.from("musicas").select("*, ministerio:ministerios(*)").order("titulo"),
      supabase.rpc("perfis_disponiveis_login"),
      supabase.auth.getSession(),
    ]);
    if (erroMinisterios || erroMusicas) setErro("Não foi possível carregar o catálogo. Verifique a configuração do Supabase.");
    setMinisterios((listaMinisterios as Ministerio[]) ?? []);
    setMusicas((listaMusicas as Musica[]) ?? []);
    setPerfisLogin((listaPerfis as PerfilDeLogin[]) ?? []);
    if (sessao.session) await carregarPerfil(sessao.session.user.id);
    setCarregando(false);
  }
  async function carregarPerfil(id: string) {
    if (!supabase) return;
    const { data } = await supabase.from("perfis").select("id, papel, ministerio_id").eq("id", id).single();
    setPerfil(data as Perfil | null);
  }
  useEffect(() => { carregar(); }, []);

  const resultado = useMemo(() => musicas.filter((m) =>
    (!busca || normalizar(`${m.titulo} ${m.artista}`).includes(normalizar(busca))) &&
    (filtro === "todos" || m.ministerio_id === filtro)
  ), [musicas, busca, filtro]);
  const totalPaginas = Math.max(1, Math.ceil(resultado.length / 10));
  const paginaAtual = Math.min(pagina, totalPaginas);
  const musicasDaPagina = resultado.slice((paginaAtual - 1) * 10, paginaAtual * 10);
  const podeEditar = (m: Musica) => perfil?.papel === "geral" || perfil?.ministerio_id === m.ministerio_id;
  const papelExibicao = perfil?.papel === "geral"
    ? "administrador geral"
    : `administrador de ${ministerios.find((m) => m.id === perfil?.ministerio_id)?.nome ?? "ministério"}`;

  function abrirNova() {
    if (!perfil) return setTela("login");
    setCampos({ ...vazio, ministerio_id: perfil.papel === "ministerio" ? perfil.ministerio_id! : ministerios[0]?.id ?? "" });
    setSelecionada(null); setErro(""); setTela("formulario");
  }
  function abrirEdicao(m: Musica) {
    setSelecionada(m); setCampos({ titulo: m.titulo, artista: m.artista, ministerio_id: m.ministerio_id, tom_original: m.tom_original, tom_modificado: m.tom_modificado, video_url: m.video_url, letra: m.letra, informacoes_adicionais: m.informacoes_adicionais }); setErro(""); setTela("formulario");
  }
  async function salvar(e: FormEvent) {
    e.preventDefault(); setErro("");
    if (!supabase) return setErro("Configure o Supabase antes de cadastrar músicas.");
    if (!campos.titulo.trim() || !campos.artista.trim() || !campos.ministerio_id || !campos.letra.trim()) return setErro("Preencha nome, artista, ministério e letra.");
    if (!urlYoutubeValida(campos.video_url ?? "")) return setErro("Informe um link válido do YouTube.");
    const dados = { ...campos, titulo: campos.titulo.trim(), artista: campos.artista.trim(), tom_modificado: campos.tom_modificado === campos.tom_original ? null : campos.tom_modificado || null, video_url: campos.video_url || null, informacoes_adicionais: campos.informacoes_adicionais || null };
    const resposta = selecionada ? await supabase.from("musicas").update(dados).eq("id", selecionada.id) : await supabase.from("musicas").insert(dados);
    if (resposta.error) return setErro(resposta.error.code === "23505" ? "Já existe uma música com este nome neste ministério." : resposta.error.message);
    await carregar(); setAviso("Música salva com sucesso."); setTela("lista");
  }
  async function apagar() {
    if (!selecionada || !supabase || !confirm(`Apagar “${selecionada.titulo}”? Esta ação não pode ser desfeita.`)) return;
    const { error } = await supabase.from("musicas").delete().eq("id", selecionada.id);
    if (error) return setErro(error.message);
    await carregar(); setSelecionada(null); setTela("lista"); setAviso("Música apagada.");
  }
  function pdf() {
    if (!selecionada) return;
    const doc = new jsPDF({ format: "a4", unit: "mm" });
    const margem = 18;
    const larguraTexto = 174;
    let y = 24;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(18);
    doc.setTextColor(239, 91, 25);
    const linhasTitulo = doc.splitTextToSize(selecionada.titulo, larguraTexto);
    doc.text(linhasTitulo, margem, y);
    y += linhasTitulo.length * 9;

    doc.setFontSize(14);
    doc.setTextColor(166, 174, 0);
    doc.text(selecionada.artista, margem, y);
    y += 14;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(12);
    doc.setTextColor(40, 40, 40);
    let letraText = doc.splitTextToSize(selecionada.letra, larguraTexto);
    doc.text(letraText, margem - 3, y, { charSpace: -0.4 });
    doc.save(`${selecionada.titulo.replace(/[^\w]+/g, "-")}.pdf`);
  }
  async function entrar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setErro("");
    if (!supabase) return setErro("Configure o Supabase antes de entrar.");
    const data = new FormData(e.currentTarget); const login = String(data.get("login") ?? "").trim().toLowerCase();
    const senha = String(data.get("senha") ?? ""); const dominio = process.env.NEXT_PUBLIC_AUTH_EMAIL_DOMAIN ?? "repertorio.local";
    const email = `${login.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, ".")}@${dominio}`;
    const { data: auth, error } = await supabase.auth.signInWithPassword({ email, password: senha });
    if (error || !auth.user) return setErro(error?.message ?? "Não foi possível iniciar a sessão.");
    await carregarPerfil(auth.user.id); setTela("lista"); setAviso("Você entrou no painel.");
  }
  async function sair() { await supabase?.auth.signOut(); setPerfil(null); setAviso("Sessão encerrada."); }
  async function adicionarMinisterio(e: FormEvent<HTMLFormElement>) { e.preventDefault(); if (!supabase) return; const nome = String(new FormData(e.currentTarget).get("nome") ?? "").trim(); if (!nome) return; const { error } = await supabase.from("ministerios").insert({ nome, ordem: ministerios.length + 1 }); if (error) setErro(error.message); else { (e.target as HTMLFormElement).reset(); carregar(); } }
  async function renomearMinisterio(ministerio: Ministerio) { const nome = prompt("Novo nome do ministério:", ministerio.nome)?.trim(); if (!nome || nome === ministerio.nome || !supabase) return; const { error } = await supabase.from("ministerios").update({ nome }).eq("id", ministerio.id); if (error) setErro(error.message); else carregar(); }
  function exportarCsv() { const cabecalho = ["Título", "Artista", "Ministério", "Tom original", "Tom modificado", "Vídeo", "Letra", "Informações adicionais", "Criada em", "Atualizada em"];
    const escapar = (valor: string | null | undefined) => `"${(valor ?? "").replaceAll('"', '""')}"`;
    const linhas = musicas.map(m => [m.titulo, m.artista, m.ministerio?.nome, m.tom_original, m.tom_modificado, m.video_url, m.letra, m.informacoes_adicionais, m.created_at, m.updated_at].map(escapar).join(","));
    const arquivo = new Blob([[cabecalho.map(escapar).join(","), ...linhas].join("\n")], { type: "text/csv;charset=utf-8" }); const url = URL.createObjectURL(arquivo); const link = document.createElement("a"); link.href = url; link.download = "repertorio-igreja.csv"; link.click(); URL.revokeObjectURL(url);
  }

  return <main className="catalogo">
    {tela !== "login" && <header className="cabecalho"><div className="cabecalho-principal"><button className="marca" onClick={() => setTela("lista")}>Repertório</button><div className="acoes-topo">{perfil?.papel === "geral" && <><button className="texto-botao" onClick={() => setTela("ministerios")}>Ministérios</button><button className="texto-botao" onClick={exportarCsv}>Exportar CSV</button></>}<button className="texto-botao" onClick={perfil ? sair : () => setTela("login")}>{perfil ? "Sair" : "Entrar"}</button></div></div>{perfil && <span className="status-login">Logado com {papelExibicao}</span>}</header>}
    {aviso && <div className="aviso" role="status">{aviso}<button onClick={() => setAviso("")} aria-label="Fechar aviso">×</button></div>}
    {!supabaseConfigurado && <div className="configuracao">Modo de configuração: informe as variáveis do Supabase para conectar o catálogo.</div>}
    {tela === "lista" && <section className="conteudo"><p className="subtitulo">Igreja · todas as músicas</p><label className="campo busca"><span>Buscar música</span><input value={busca} onChange={(e) => { setBusca(e.target.value); setPagina(1); }} placeholder="Digite o nome da música" /></label>{perfil && <div className="botao-adicionar-container"><button className="botao-adicionar" onClick={abrirNova}>+ Adicionar música</button></div>}{!busca.trim() && <div className="filtros" aria-label="Filtrar por ministério"><button className={filtro === "todos" ? "ativo" : ""} onClick={() => { setFiltro("todos"); setPagina(1); }}>Todos</button>{ministerios.map((m) => <button className={filtro === m.id ? "ativo" : ""} onClick={() => { setFiltro(m.id); setPagina(1); }} key={m.id}>{m.nome}</button>)}</div>}{carregando ? <p>Carregando repertório…</p> : resultado.length ? <><div className="lista">{musicasDaPagina.map((m) => <button className="cartao-musica" onClick={() => { setSelecionada(m); setTela("detalhe"); }} key={m.id}><span><strong>{m.titulo}</strong><small>{m.artista} · {m.ministerio?.nome}</small></span><b>Tom {m.tom_modificado ?? m.tom_original}</b></button>)}</div>{totalPaginas > 1 && <nav className="paginacao" aria-label="Paginação de músicas">{Array.from({ length: totalPaginas }, (_, indice) => <button key={indice + 1} className={paginaAtual === indice + 1 ? "pagina-ativa" : ""} onClick={() => setPagina(indice + 1)} aria-label={`Página ${indice + 1}`} aria-current={paginaAtual === indice + 1 ? "page" : undefined}>{indice + 1}</button>)}</nav>}</> : <div className="vazio"><strong>Nenhuma música disponível</strong></div>}</section>}
    {tela === "detalhe" && selecionada && <section className="conteudo detalhe"><button className="voltar" onClick={() => setTela("lista")}>‹ Voltar</button><div className="detalhe-cabecalho"><div><h1>{selecionada.titulo}</h1><p className="subtitulo">{selecionada.artista}</p></div><div className="metadados-musica"><div className="tom-resumo"><small>Tom</small><b>{selecionada.tom_modificado ?? selecionada.tom_original}</b>{selecionada.tom_modificado && <span>Original: {selecionada.tom_original}</span>}</div><span className="selo">{selecionada.ministerio?.nome}</span></div></div>{youtubeEmbed(selecionada.video_url) ? <div className="video-container"><iframe src={youtubeEmbed(selecionada.video_url)!} title={`Videoclipe de ${selecionada.titulo}`} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0 }} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" /></div> : <div className="sem-video">Nenhum videoclipe cadastrado</div>}<div className="botoes"><button className="primario" onClick={pdf}>↓ Letra em PDF</button>{podeEditar(selecionada) && <button className="secundario" onClick={() => abrirEdicao(selecionada)}>Editar</button>}{podeEditar(selecionada) && <button className="perigo" onClick={apagar}>Apagar</button>}</div><article><h2>Letra</h2><p className="letra">{selecionada.letra}</p>{selecionada.informacoes_adicionais && <><h2>Informações adicionais</h2><p className="letra">{selecionada.informacoes_adicionais}</p></>}</article></section>}
    {tela === "formulario" && <section className="conteudo"><button className="voltar" onClick={() => setTela(selecionada ? "detalhe" : "lista")}>‹ Cancelar</button><h1>{selecionada ? "Editar música" : "Nova música"}</h1><form className="formulario" onSubmit={salvar}><Campo label="Nome da música" value={campos.titulo} onChange={(v) => setCampos({...campos, titulo:v})}/><Campo label="Artista" value={campos.artista} onChange={(v) => setCampos({...campos, artista:v})}/><div className="duas-colunas"><Selecao label="Tom original" value={campos.tom_original} onChange={(v) => setCampos({...campos, tom_original:v})}/><Selecao label="Tom modificado (opcional)" value={campos.tom_modificado ?? ""} onChange={(v) => setCampos({...campos, tom_modificado:v || null})} opcional/></div>{perfil?.papel === "geral" ? <label className="campo"><span>Ministério</span><select value={campos.ministerio_id} onChange={(e) => setCampos({...campos, ministerio_id:e.target.value})}>{ministerios.map((m) => <option value={m.id} key={m.id}>{m.nome}</option>)}</select></label> : <p className="ministerio-fixo">Ministério: <b>{ministerios.find(m => m.id === campos.ministerio_id)?.nome}</b></p>}<Campo label="Link do vídeo (YouTube, opcional)" value={campos.video_url ?? ""} onChange={(v) => setCampos({...campos, video_url:v || null})}/><Campo label="Letra" value={campos.letra} onChange={(v) => setCampos({...campos, letra:v})} area/><Campo label="Informações adicionais (opcional)" value={campos.informacoes_adicionais ?? ""} onChange={(v) => setCampos({...campos, informacoes_adicionais:v || null})} area/>{erro && <p className="erro">{erro}</p>}<button className="primario" type="submit">Salvar música</button></form></section>}
    {tela === "login" && <section className="login-tela"><div className="login-topo"><button className="botao-voltar" onClick={() => setTela("lista")}>‹ Voltar</button></div><div className="login-introducao"><h1>Entrar</h1><p>Acesso para a liderança de cada ministério</p></div><form className="login-formulario" onSubmit={entrar}><label className="campo"><span>Perfil</span><select name="login" defaultValue="" required aria-label="Selecione o perfil de acesso"><option value="" disabled>Selecione o perfil</option>{perfisLogin.map((perfilLogin) => <option value={perfilLogin.login} key={perfilLogin.login}>{perfilLogin.nome}</option>)}</select></label><label className="campo"><span>Senha</span><input name="senha" type="password" autoComplete="current-password" /></label>{erro && <p className="erro">{erro}</p>}<button className="primario" type="submit">Entrar</button></form><p className="login-ajuda">Sem acesso? Fale com o administrador geral.</p></section>}
    {tela === "ministerios" && <section className="conteudo estreito"><button className="voltar" onClick={() => setTela("lista")}>‹ Voltar</button><h1>Ministérios</h1><p className="subtitulo">A gestão de credenciais continua no painel do Supabase.</p><div className="lista-simples">{ministerios.map(m => <div className="linha-ministerio" key={m.id}><span>{m.ordem}. {m.nome}</span><button className="texto-botao" onClick={() => renomearMinisterio(m)}>Renomear</button></div>)}</div><form className="formulario" onSubmit={adicionarMinisterio}><Campo label="Novo ministério" name="nome"/><button className="primario">Adicionar ministério</button>{erro && <p className="erro">{erro}</p>}</form></section>}
  </main>;
}

function Campo({ label, value, onChange, area, name, type = "text", placeholder }: { label: string; value?: string; onChange?: (v: string) => void; area?: boolean; name?: string; type?: string; placeholder?: string }) { return <label className="campo"><span>{label}</span>{area ? <textarea name={name} value={value} onChange={(e) => onChange?.(e.target.value)} /> : <input name={name} type={type} value={value} onChange={(e) => onChange?.(e.target.value)} placeholder={placeholder}/>}</label>; }
function Selecao({ label, value, onChange, opcional }: { label: string; value: string; onChange: (v: string) => void; opcional?: boolean }) { return <label className="campo"><span>{label}</span><select value={value} onChange={(e) => onChange(e.target.value)}>{opcional && <option value="">Nenhum</option>}{TONS.map(t => <option key={t}>{t}</option>)}</select></label>; }
