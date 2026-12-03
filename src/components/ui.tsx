import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Children, useEffect, useState, type ComponentProps, type ReactNode } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import Animated, { Easing, FadeIn, FadeInDown, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CoresClaro, CoresEscuro, Espaco, Raio, type Paleta } from '@/constants/theme';
import { useCores, useTema } from '@/lib/tema';
import { router } from 'expo-router';

import { categoria, categoriasDoTipo, todasCategorias, type CategoriaId } from '@/lib/categorias';
import { useCategorias } from '@/lib/categoriasContexto';
import { formatarComSinal, formatarReais } from '@/lib/dinheiro';
import { GLOSSARIO, type EntradaGlossario, type TermoId } from '@/lib/glossario';
import type { TipoTransacao } from '@/lib/types';

export type NomeIcone = ComponentProps<typeof MaterialCommunityIcons>['name'];

export function Icone({ nome, tamanho = 22, cor }: { nome: NomeIcone; tamanho?: number; cor?: string }) {
  const Cores = useCores();
  return <MaterialCommunityIcons name={nome} size={tamanho} color={cor ?? Cores.texto} />;
}

// ------------------------------------------------------------------ Tela
export function Tela({
  children,
  rolar = true,
  atualizando,
  aoAtualizar,
  bordas = ['top'],
}: {
  children: ReactNode;
  rolar?: boolean;
  atualizando?: boolean;
  aoAtualizar?: () => void;
  bordas?: ('top' | 'bottom')[];
}) {
  const estilos = useEstilos();
  return (
    <SafeAreaView style={estilos.tela} edges={bordas}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {rolar ? (
          <ScrollView
            contentContainerStyle={estilos.conteudo}
            keyboardShouldPersistTaps="handled"
            refreshControl={aoAtualizar ? <RefreshControl refreshing={!!atualizando} onRefresh={aoAtualizar} /> : undefined}>
            {children}
          </ScrollView>
        ) : (
          <View style={[estilos.conteudo, { flex: 1 }]}>{children}</View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ------------------------------------------------------------------ Glossário
/**
 * "?" discreto (quase transparente) ao lado de um termo financeiro; ao tocar, abre um cartão pequeno
 * com a descrição do termo (src/lib/glossario.ts). Fecha ao tocar fora ou em "Entendi".
 */
export function Ajuda({ termo, cor, tamanho = 15 }: { termo: TermoId; cor?: string; tamanho?: number }) {
  const Cores = useCores();
  const estilos = useEstilos();
  const [aberto, setAberto] = useState(false);
  const e: EntradaGlossario = GLOSSARIO[termo];
  return (
    <>
      <Pressable
        onPress={() => setAberto(true)}
        hitSlop={12}
        // no navegador, "button" vira <button> e não pode ficar dentro de outro botão (ex.: cabeçalho do Aviso)
        accessibilityRole={Platform.OS === 'web' ? undefined : 'button'}
        accessibilityLabel={`O que é ${e.termo}?`}
        style={({ pressed }) => ({ opacity: pressed ? 0.8 : 0.4, padding: 2 })}>
        <Icone nome="help-circle-outline" tamanho={tamanho} cor={cor ?? Cores.textoSecundario} />
      </Pressable>
      {aberto && (
        <Modal visible transparent animationType="fade" onRequestClose={() => setAberto(false)}>
          <Pressable
            style={[estilos.fundoModal, { alignItems: 'center', justifyContent: 'center', padding: Espaco.xl }]}
            onPress={() => setAberto(false)}>
            {/* toque dentro do cartão não fecha */}
            <Pressable onPress={() => {}} style={[estilos.cartao, { width: '100%', maxWidth: 360, gap: Espaco.sm }]}>
              <View style={estilos.linhaCentro}>
                <Icone nome="help-circle" tamanho={20} cor={Cores.primaria} />
                <Text style={[estilos.subtitulo, { flex: 1 }]}>{e.termo}</Text>
              </View>
              <Text style={{ color: Cores.texto, fontSize: 15, lineHeight: 21 }}>{e.descricao}</Text>
              {e.exemplo && (
                <Text style={{ color: Cores.textoSecundario, fontSize: 13, fontStyle: 'italic' }}>Exemplo: {e.exemplo}</Text>
              )}
              <Botao titulo="Entendi" variante="texto" style={{ alignSelf: 'flex-end', minHeight: 36 }} aoTocar={() => setAberto(false)} />
            </Pressable>
          </Pressable>
        </Modal>
      )}
    </>
  );
}

/** Texto + "?" do glossário na mesma linha (só quando houver termo). */
function ComTermo({ termo, children }: { termo?: TermoId; children: ReactNode }) {
  if (!termo) return children;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1 }}>
      {children}
      <Ajuda termo={termo} />
    </View>
  );
}

// ------------------------------------------------------------------ Texto
type PropsTexto = { children: ReactNode; style?: StyleProp<TextStyle>; termo?: TermoId };
export function Titulo({ children, style, termo }: PropsTexto) {
  const estilos = useEstilos();
  return (
    <ComTermo termo={termo}>
      <Text style={[estilos.titulo, style]}>{children}</Text>
    </ComTermo>
  );
}
export function Subtitulo({ children, style, termo }: PropsTexto) {
  const estilos = useEstilos();
  return (
    <ComTermo termo={termo}>
      <Text style={[estilos.subtitulo, style]}>{children}</Text>
    </ComTermo>
  );
}
export function Rotulo({ children, style, termo }: PropsTexto) {
  const estilos = useEstilos();
  return (
    <ComTermo termo={termo}>
      <Text style={[estilos.rotulo, style]}>{children}</Text>
    </ComTermo>
  );
}
export function Corpo({ children, style, numberOfLines }: { children: ReactNode; style?: StyleProp<TextStyle>; numberOfLines?: number }) {
  const estilos = useEstilos();
  return (
    <Text style={[estilos.corpo, style]} numberOfLines={numberOfLines}>
      {children}
    </Text>
  );
}

export function Valor({
  centavos,
  tipo,
  tamanho = 16,
  colorir = true,
  style,
}: {
  centavos: number;
  tipo?: TipoTransacao;
  tamanho?: number;
  colorir?: boolean;
  style?: StyleProp<TextStyle>;
}) {
  const Cores = useCores();
  const t = tipo ?? (centavos < 0 ? 'despesa' : 'receita');
  const cor = !colorir ? Cores.texto : t === 'despesa' ? Cores.despesa : Cores.receita;
  const texto = tipo ? formatarComSinal(centavos, tipo) : formatarReais(centavos);
  return <Text style={[{ fontSize: tamanho, fontWeight: '700', color: cor, fontVariant: ['tabular-nums'] }, style]}>{texto}</Text>;
}

// ------------------------------------------------------------------ Cartão
export function Cartao({ children, style, aoTocar }: { children: ReactNode; style?: StyleProp<ViewStyle>; aoTocar?: () => void }) {
  const estilos = useEstilos();
  if (aoTocar) {
    return (
      <Pressable onPress={aoTocar} style={({ pressed }) => [estilos.cartao, pressed && { opacity: 0.7 }, style]}>
        {children}
      </Pressable>
    );
  }
  return <View style={[estilos.cartao, style]}>{children}</View>;
}

// ------------------------------------------------------------------ Botão
export function Botao({
  titulo,
  aoTocar,
  variante = 'primario',
  carregando,
  desabilitado,
  icone,
  style,
}: {
  titulo: string;
  aoTocar: () => void;
  variante?: 'primario' | 'secundario' | 'perigo' | 'texto';
  carregando?: boolean;
  desabilitado?: boolean;
  icone?: NomeIcone;
  style?: StyleProp<ViewStyle>;
}) {
  const Cores = useCores();
  const estilos = useEstilos();
  const v = {
    primario: { bg: Cores.primaria, fg: '#fff', borda: Cores.primaria },
    secundario: { bg: Cores.superficie, fg: Cores.primaria, borda: Cores.primaria },
    perigo: { bg: Cores.perigo, fg: '#fff', borda: Cores.perigo },
    texto: { bg: 'transparent', fg: Cores.primaria, borda: 'transparent' },
  }[variante];
  const off = desabilitado || carregando;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={off}
      onPress={aoTocar}
      style={({ pressed }) => [
        estilos.botao,
        { backgroundColor: v.bg, borderColor: v.borda, opacity: off ? 0.5 : pressed ? 0.8 : 1 },
        style,
      ]}>
      {carregando ? (
        <ActivityIndicator color={v.fg} />
      ) : (
        <View style={estilos.linhaCentro}>
          {icone && <Icone nome={icone} cor={v.fg} tamanho={20} />}
          <Text style={[estilos.botaoTexto, { color: v.fg }]}>{titulo}</Text>
        </View>
      )}
    </Pressable>
  );
}

// ------------------------------------------------------------------ Campo
export function Campo({
  rotulo,
  erro,
  ajuda,
  termo,
  ...props
}: TextInputProps & { rotulo: string; erro?: string | null; ajuda?: string; termo?: TermoId }) {
  const Cores = useCores();
  const estilos = useEstilos();
  return (
    <View style={{ marginBottom: Espaco.md }}>
      <Rotulo termo={termo}>{rotulo}</Rotulo>
      <TextInput
        placeholderTextColor={Cores.textoSecundario}
        {...props}
        style={[estilos.campo, erro ? { borderColor: Cores.perigo } : null, props.style]}
      />
      {erro ? <Text style={estilos.erro}>{erro}</Text> : ajuda ? <Text style={estilos.ajuda}>{ajuda}</Text> : null}
    </View>
  );
}

// ------------------------------------------------------------------ Seletores
export function Segmentos<T extends string>({
  opcoes,
  valor,
  aoMudar,
}: {
  opcoes: { valor: T; rotulo: string }[];
  valor: T;
  aoMudar: (v: T) => void;
}) {
  const Cores = useCores();
  const estilos = useEstilos();
  // A "pílula" verde desliza até a opção escolhida em vez de trocar de lugar de uma vez.
  const [largura, setLargura] = useState(0);
  const indice = Math.max(0, opcoes.findIndex((o) => o.valor === valor));
  const larguraItem = largura / opcoes.length;
  const x = useSharedValue(0);
  const medido = useSharedValue(false);

  useEffect(() => {
    if (!larguraItem) return;
    const destino = indice * larguraItem;
    // primeira medição: posiciona direto, sem animar a partir do zero
    x.set(medido.get() ? withTiming(destino, { duration: DURACAO, easing: Easing.out(Easing.cubic) }) : destino);
    medido.set(true);
  }, [indice, larguraItem, x, medido]);

  const estiloPilula = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));

  return (
    <View style={estilos.segmentos}>
      <View style={{ flexDirection: 'row', flex: 1 }} onLayout={(e) => setLargura(e.nativeEvent.layout.width)}>
        {larguraItem > 0 && <Animated.View style={[estilos.pilula, { width: larguraItem }, estiloPilula]} />}
        {opcoes.map((o) => {
          const ativo = o.valor === valor;
          return (
            <Pressable
              key={o.valor}
              accessibilityRole="button"
              accessibilityState={{ selected: ativo }}
              onPress={() => aoMudar(o.valor)}
              style={estilos.segmento}>
              <Text style={{ color: ativo ? '#fff' : Cores.texto, fontWeight: '600' }} numberOfLines={1}>
                {o.rotulo}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Duração padrão das transições (ms). */
const DURACAO = 220;

/**
 * Faz o conteúdo aparecer suavemente sempre que `chave` muda
 * (ex.: ao trocar entre Despesas e Receitas).
 */
export function Transicao({ chave, children, style }: { chave: string; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <Animated.View key={chave} entering={FadeIn.duration(DURACAO)} style={style}>
      {children}
    </Animated.View>
  );
}

export function SeletorCategoria({
  tipo,
  valor,
  aoMudar,
}: {
  tipo?: TipoTransacao;
  valor: CategoriaId;
  aoMudar: (c: CategoriaId) => void;
}) {
  const Cores = useCores();
  const estilos = useEstilos();
  // `versao` faz a lista atualizar quando o usuário cria/renomeia categorias
  const { versao } = useCategorias();
  const lista = tipo ? categoriasDoTipo(tipo) : todasCategorias();
  return (
    <View style={{ marginBottom: Espaco.md }} key={versao}>
      <Rotulo>Categoria</Rotulo>
      <View style={estilos.chips}>
        {lista.map((c) => {
          const ativo = c.id === valor;
          return (
            <Pressable
              key={c.id}
              onPress={() => aoMudar(c.id)}
              style={[estilos.chip, ativo && { backgroundColor: c.cor, borderColor: c.cor }]}>
              <Icone nome={c.icone as NomeIcone} tamanho={16} cor={ativo ? '#fff' : c.cor} />
              <Text style={{ color: ativo ? '#fff' : Cores.texto, fontSize: 13 }}>{c.nome}</Text>
            </Pressable>
          );
        })}
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push({ pathname: '/categoria', params: { tipo: tipo ?? 'despesa' } })}
          style={[estilos.chip, { borderStyle: 'dashed', borderColor: Cores.primaria }]}>
          <Icone nome="plus" tamanho={16} cor={Cores.primaria} />
          <Text style={{ color: Cores.primaria, fontSize: 13 }}>Nova categoria</Text>
        </Pressable>
      </View>
    </View>
  );
}

export function LinhaSwitch({
  rotulo,
  valor,
  aoMudar,
  ajuda,
  termo,
}: {
  rotulo: string;
  valor: boolean;
  aoMudar: (v: boolean) => void;
  ajuda?: string;
  termo?: TermoId;
}) {
  const Cores = useCores();
  const estilos = useEstilos();
  return (
    <View style={[estilos.linhaEntre, { marginBottom: Espaco.md }]}>
      <View style={{ flex: 1, paddingRight: Espaco.md }}>
        <ComTermo termo={termo}>
          <Corpo>{rotulo}</Corpo>
        </ComTermo>
        {ajuda && <Text style={estilos.ajuda}>{ajuda}</Text>}
      </View>
      <Switch value={valor} onValueChange={aoMudar} trackColor={{ true: Cores.primaria }} />
    </View>
  );
}

// ------------------------------------------------------------------ Avisos
/**
 * Aviso/alerta. Com título e conteúdo, aparece RECOLHIDO (só o título) e expande para baixo ao ser
 * tocado, mostrando o texto e os botões (decisão da equipe, 02/12/2026: avisos poluíam a tela).
 * `fixo` mantém sempre aberto (instruções essenciais ao fluxo, ex.: confirmar e-mail, excluir conta).
 * Sem título (ex.: mensagens de erro de formulário) o aviso fica sempre visível por inteiro.
 */
export function Aviso({
  tipo = 'info',
  titulo,
  children,
  icone,
  fixo = false,
  termo,
}: {
  tipo?: 'info' | 'alerta' | 'perigo';
  titulo?: string;
  children?: ReactNode;
  icone?: NomeIcone;
  fixo?: boolean;
  /** termo do glossário explicado pelo "?" ao lado do título */
  termo?: TermoId;
}) {
  const Cores = useCores();
  const estilos = useEstilos();
  const [aberto, setAberto] = useState(false);
  const c = {
    info: { fg: Cores.info, bg: Cores.infoFundo, i: 'information' as NomeIcone },
    alerta: { fg: Cores.alerta, bg: Cores.alertaFundo, i: 'alert' as NomeIcone },
    perigo: { fg: Cores.perigo, bg: Cores.perigoFundo, i: 'alert-octagon' as NomeIcone },
  }[tipo];
  const itens = Children.toArray(children);
  // Texto solto (inclusive misturado com variáveis, ex.: "para {email}.") precisa ficar dentro de <Text>
  const corpo =
    itens.length === 0 ? null : itens.every((x) => typeof x === 'string' || typeof x === 'number') ? (
      <Text style={{ color: Cores.texto }}>{children}</Text>
    ) : (
      children
    );
  const recolhivel = !!titulo && corpo != null && !fixo;

  if (!recolhivel) {
    return (
      <View style={[estilos.aviso, { backgroundColor: c.bg, borderColor: c.fg }]}>
        <Icone nome={icone ?? c.i} cor={c.fg} />
        <View style={{ flex: 1 }}>
          {titulo && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: corpo ? 2 : 0 }}>
              <Text style={{ flexShrink: 1, fontWeight: '700', color: c.fg }}>{titulo}</Text>
              {termo && <Ajuda termo={termo} cor={c.fg} />}
            </View>
          )}
          {corpo}
        </View>
      </View>
    );
  }

  // O cabeçalho (ícone + título + seta) ocupa o cartão inteiro quando recolhido e é a área de toque;
  // o corpo fica fora dele para que os botões do aviso não fiquem dentro de outro botão.
  return (
    <View style={[estilos.aviso, { flexDirection: 'column', gap: 0, padding: 0, backgroundColor: c.bg, borderColor: c.fg }]}>
      <Pressable
        onPress={() => setAberto((a) => !a)}
        accessibilityRole="button"
        accessibilityState={{ expanded: aberto }}
        accessibilityHint={aberto ? 'Toque para recolher' : 'Toque para ver os detalhes'}
        style={({ pressed }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          gap: Espaco.sm,
          padding: Espaco.md,
          paddingBottom: aberto ? Espaco.xs : Espaco.md,
          opacity: pressed ? 0.7 : 1,
        })}>
        <Icone nome={icone ?? c.i} cor={c.fg} />
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Text style={{ flexShrink: 1, fontWeight: '700', color: c.fg }}>{titulo}</Text>
          {termo && <Ajuda termo={termo} cor={c.fg} />}
        </View>
        <Icone nome={aberto ? 'chevron-up' : 'chevron-down'} tamanho={20} cor={c.fg} />
      </Pressable>
      {aberto && (
        <Animated.View
          entering={FadeInDown.duration(180)}
          style={{ paddingLeft: Espaco.md + 22 + Espaco.sm, paddingRight: Espaco.md, paddingBottom: Espaco.md }}>
          {corpo}
        </Animated.View>
      )}
    </View>
  );
}

export function Vazio({ icone = 'inbox', texto }: { icone?: NomeIcone; texto: string }) {
  const Cores = useCores();
  return (
    <View style={{ alignItems: 'center', padding: Espaco.xl, gap: Espaco.sm }}>
      <Icone nome={icone} tamanho={40} cor={Cores.textoSecundario} />
      <Text style={{ color: Cores.textoSecundario, textAlign: 'center' }}>{texto}</Text>
    </View>
  );
}

export function Carregando() {
  const Cores = useCores();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: Espaco.xl }}>
      <ActivityIndicator color={Cores.primaria} size="large" />
    </View>
  );
}

export function IconeCategoria({ id, tamanho = 36 }: { id: string; tamanho?: number }) {
  const c = categoria(id);
  return (
    <View
      style={{
        width: tamanho,
        height: tamanho,
        borderRadius: tamanho / 2,
        backgroundColor: c.cor + '22',
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <Icone nome={c.icone as NomeIcone} cor={c.cor} tamanho={tamanho * 0.55} />
    </View>
  );
}

/** Folha inferior simples (modal). */
export function Folha({ visivel, aoFechar, titulo, children }: { visivel: boolean; aoFechar: () => void; titulo: string; children: ReactNode }) {
  const estilos = useEstilos();
  return (
    <Modal visible={visivel} transparent animationType="slide" onRequestClose={aoFechar}>
      <Pressable style={estilos.fundoModal} onPress={aoFechar} />
      <View style={estilos.folha}>
        <View style={[estilos.linhaEntre, { marginBottom: Espaco.md }]}>
          <Subtitulo>{titulo}</Subtitulo>
          <Pressable onPress={aoFechar} hitSlop={12}>
            <Icone nome="close" />
          </Pressable>
        </View>
        <ScrollView keyboardShouldPersistTaps="handled">{children}</ScrollView>
      </View>
    </Modal>
  );
}

export function Separador() {
  const Cores = useCores();
  return <View style={{ height: 1, backgroundColor: Cores.borda, marginVertical: Espaco.sm }} />;
}

function criarEstilos(Cores: Paleta) {
  return StyleSheet.create({
  tela: { flex: 1, backgroundColor: Cores.fundo },
  conteudo: { padding: Espaco.lg, paddingBottom: Espaco.xxl * 2, gap: Espaco.md },
  titulo: { fontSize: 26, fontWeight: '800', color: Cores.texto },
  subtitulo: { fontSize: 18, fontWeight: '700', color: Cores.texto },
  rotulo: { fontSize: 13, fontWeight: '600', color: Cores.textoSecundario, marginBottom: Espaco.xs },
  corpo: { fontSize: 15, color: Cores.texto },
  cartao: {
    backgroundColor: Cores.superficie,
    borderRadius: Raio.lg,
    padding: Espaco.lg,
    borderWidth: 1,
    borderColor: Cores.borda,
  },
  botao: {
    minHeight: 48,
    borderRadius: Raio.md,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Espaco.lg,
  },
  botaoTexto: { fontSize: 16, fontWeight: '700' },
  campo: {
    backgroundColor: Cores.superficie,
    borderWidth: 1,
    borderColor: Cores.borda,
    borderRadius: Raio.md,
    paddingHorizontal: Espaco.md,
    paddingVertical: Platform.OS === 'ios' ? 14 : 10,
    fontSize: 16,
    color: Cores.texto,
  },
  erro: { color: Cores.perigo, fontSize: 13, marginTop: Espaco.xs },
  ajuda: { color: Cores.textoSecundario, fontSize: 12, marginTop: Espaco.xs },
  segmentos: {
    flexDirection: 'row',
    backgroundColor: Cores.superficie,
    borderRadius: Raio.md,
    borderWidth: 1,
    borderColor: Cores.borda,
    padding: 3,
    marginBottom: Espaco.md,
  },
  segmento: { flex: 1, alignItems: 'center', paddingVertical: 9, paddingHorizontal: 4, borderRadius: Raio.sm },
  pilula: { position: 'absolute', top: 0, bottom: 0, left: 0, borderRadius: Raio.sm, backgroundColor: Cores.primaria },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Espaco.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Cores.borda,
    backgroundColor: Cores.superficie,
  },
  aviso: { flexDirection: 'row', gap: Espaco.sm, padding: Espaco.md, borderRadius: Raio.md, borderLeftWidth: 4 },
  linhaCentro: { flexDirection: 'row', alignItems: 'center', gap: Espaco.sm },
  linhaEntre: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  fundoModal: { flex: 1, backgroundColor: '#0006' },
  folha: {
    backgroundColor: Cores.fundo,
    borderTopLeftRadius: Raio.lg,
    borderTopRightRadius: Raio.lg,
    padding: Espaco.lg,
    paddingBottom: Espaco.xxl,
    maxHeight: '85%',
  },
});
}

const ESTILOS = { claro: criarEstilos(CoresClaro), escuro: criarEstilos(CoresEscuro) };

/** Estilos compartilhados no tema ativo. */
export function useEstilos() {
  return ESTILOS[useTema().esquema];
}
