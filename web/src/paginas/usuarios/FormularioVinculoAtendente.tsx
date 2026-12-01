import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useApi } from "../../api/useApi";
import type { Atendente, AtendenteSoftDesk, VinculoAtendenteEntrada } from "../../api/tipos";
import { CampoEmailTeams } from "./CampoEmailTeams";
import styles from "./Formularios.module.css";

interface Props {
  nomeUsuario: string;
  codigoAtual: number | null;
  atendentes: Atendente[];
  /** Codigos que nao podem virar atendente novo: ja estao no rodizio ou vinculados a outra conta. */
  codigosIndisponiveis: number[];
  onSalvar: (entrada: VinculoAtendenteEntrada) => Promise<void>;
  onCancelar: () => void;
}

function valorRestaurar(codigo: number): string {
  return `restaurar:${codigo}`;
}

function valorNovo(codigo: number): string {
  return `novo:${codigo}`;
}

export function FormularioVinculoAtendente({
  nomeUsuario,
  codigoAtual,
  atendentes,
  codigosIndisponiveis,
  onSalvar,
  onCancelar,
}: Props) {
  const api = useApi();
  const atendenteAtual = atendentes.find((a) => a.codigoAtendente === codigoAtual);
  const removido = codigoAtual !== null && !atendenteAtual;
  const [valor, setValor] = useState(
    removido ? valorRestaurar(codigoAtual) : codigoAtual === null ? "" : String(codigoAtual)
  );
  const [emailTeams, setEmailTeams] = useState(atendenteAtual?.emailTeams ?? "");
  const [softDesk, setSoftDesk] = useState<AtendenteSoftDesk[] | null>(null);
  const [erroSoftDesk, setErroSoftDesk] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  // Atendentes do SoftDesk que ainda nao estao no rodizio - escolher um deles
  // cria o atendente no fim da fila (mesma lista da Nova conta).
  useEffect(() => {
    api<AtendenteSoftDesk[]>("/usuarios/atendentes-softdesk")
      .then(setSoftDesk)
      .catch((err) => setErroSoftDesk(err instanceof Error ? err.message : String(err)));
  }, [api]);

  const foraDoRodizio = useMemo(
    () =>
      (softDesk ?? []).filter((a) => !codigosIndisponiveis.includes(a.codigo) && a.codigo !== codigoAtual),
    [softDesk, codigosIndisponiveis, codigoAtual]
  );

  const selecionado = useMemo(
    () => atendentes.find((a) => String(a.codigoAtendente) === valor),
    [atendentes, valor]
  );
  const novo = valor.startsWith("novo:") ? foraDoRodizio.find((a) => valorNovo(a.codigo) === valor) : undefined;

  function escolher(novoValor: string) {
    setValor(novoValor);
    // Traz o e-mail do Teams que o atendente escolhido ja tem, pra conferir.
    const atendente = atendentes.find((a) => String(a.codigoAtendente) === novoValor);
    if (atendente?.emailTeams) setEmailTeams(atendente.emailTeams);
  }

  async function enviar(ev: FormEvent) {
    ev.preventDefault();
    setErro(null);
    setEnviando(true);
    try {
      const prefixo = valor.startsWith("restaurar:") ? "restaurar:" : valor.startsWith("novo:") ? "novo:" : "";
      const codigo = valor ? Number(valor.slice(prefixo.length)) : null;
      await onSalvar({
        codigoAtendente: codigo,
        garantirNoRodizio: prefixo !== "" || selecionado?.ativo === false,
        emailTeams,
      });
    } catch (err) {
      setErro(err instanceof Error ? err.message : String(err));
      setEnviando(false);
    }
  }

  return (
    <form className={styles.form} onSubmit={enviar}>
      <p className={styles.explicacao}>
        O vínculo define qual atendente esta conta pode gerenciar. Se ele estiver removido, inativo ou ainda fora do
        rodízio, também será colocado no rodízio.
      </p>

      <label className={styles.campo}>
        Atendente de {nomeUsuario}
        <select value={valor} onChange={(ev) => escolher(ev.target.value)}>
          <option value="">Nenhum (só gestão, fora do rodízio)</option>
          {removido && (
            <option value={valorRestaurar(codigoAtual)}>
              {nomeUsuario} (#{codigoAtual}) — recolocar no rodízio
            </option>
          )}
          {atendentes.length > 0 && (
            <optgroup label="No rodízio">
              {atendentes.map((a) => (
                <option key={a.codigoAtendente} value={a.codigoAtendente}>
                  {a.nome} (#{a.codigoAtendente}){a.ativo ? "" : " — reativar no rodízio"}
                </option>
              ))}
            </optgroup>
          )}
          {foraDoRodizio.length > 0 && (
            <optgroup label="SoftDesk — adicionar ao rodízio">
              {foraDoRodizio.map((a) => (
                <option key={a.codigo} value={valorNovo(a.codigo)}>
                  {a.nome} (#{a.codigo})
                </option>
              ))}
            </optgroup>
          )}
        </select>
      </label>

      {softDesk === null && !erroSoftDesk && <p className={styles.explicacao}>Buscando atendentes no SoftDesk...</p>}
      {erroSoftDesk && <p className={styles.erro}>{erroSoftDesk}</p>}

      {valor && <CampoEmailTeams valor={emailTeams} onMudar={setEmailTeams} />}

      {removido && valor === valorRestaurar(codigoAtual) && (
        <p className={styles.aviso}>
          O código #{codigoAtual} ficou preservado na conta. {nomeUsuario} será recriado como ativo no fim da fila;
          depois você poderá reordená-lo na aba Rodízio.
        </p>
      )}

      {novo && (
        <p className={styles.aviso}>
          {nomeUsuario} entra ativo no fim da fila com o código #{novo.codigo}; depois você poderá reordená-lo na aba
          Rodízio.
        </p>
      )}

      {selecionado && !selecionado.ativo && (
        <p className={styles.aviso}>{selecionado.nome} será reativado na posição que já ocupa no rodízio.</p>
      )}

      {erro && <p className={styles.erro}>{erro}</p>}

      <div className={styles.acoes}>
        <button type="submit" disabled={enviando}>
          {enviando ? "Salvando..." : "Salvar vínculo"}
        </button>
        <button type="button" className="botao-secundario" onClick={onCancelar} disabled={enviando}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
