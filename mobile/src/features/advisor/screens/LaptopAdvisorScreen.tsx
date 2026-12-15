import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { getApiErrorMessage } from "../../../shared/api/client";
import {
  compareLaptops,
  getAdvisorTurn,
  getLaptopRecommendations,
  type RecommendedLaptop,
} from "../../../shared/api/advisorApi";
import { getLaptopModels, getLaptopUnits } from "../../../shared/api/inventoryApi";
import { spacing } from "../../../shared/config/theme";
import { useColors, useThemedStyles, type ColorTokens } from "../../../shared/config/ThemeProvider";
import { BrandHeader } from "../../inventory/components/HomeDashboardUI";
import { AIOrb, type OrbState } from "../components/AIOrb";
import { ChatBubble } from "../components/ChatBubble";
import { ChatComposer } from "../components/ChatComposer";
import { ComparisonTable } from "../components/ComparisonTable";
import { RecommendationCard } from "../components/RecommendationCard";
import { formatAdvisorPrice, hasInitialLaptopUse, hasUseDescription, parseBudget } from "../utils/advisorText";
import { PrimaryButton } from "../../../shared/ui/PrimaryButton";

import { budgetChoices } from "../utils/budgetChoices";

const DEFAULT_BUDGET_CAP = 100000;
const NEEDS_LIMIT = 1000;
const QUESTION_LIMIT = 300;
const USE_CHIPS = ["Oficina", "Programación", "Videojuegos", "Diseño"];
const QUESTION_CHIPS = [
  "¿Cuál es mejor?",
  "Diferencias clave",
  "¿Cuál rinde más para mi uso?",
  "¿Mejor relación calidad-precio?",
];
const GREETING =
  "¡Hola! Soy Caelestia. Cuéntame qué tipo de laptop necesitas y cuál es tu presupuesto, y te ayudaré a encontrar la mejor opción.";

type Message =
  | { id: string; kind: "text"; role: "assistant" | "user"; text: string; source?: "ai" | "rules"; asksBudget?: boolean }
  | { id: string; kind: "recommendations"; models: RecommendedLaptop[]; note: string | null }
  | { id: string; kind: "error"; text: string; budget: number; needs: string };

// A message without its id: the id is assigned when it is appended.
type NewMessage = Message extends infer M ? (M extends Message ? Omit<M, "id"> : never) : never;

type Draft = { needs: string; budget: number | null };

let messageCounter = 0;
const newId = () => `m${++messageCounter}`;
const greeting = (): Message => ({ id: "greeting", kind: "text", role: "assistant", text: GREETING });

/**
 * The advisor as a text chat. The customer writes what they need and their budget; the app reads the
 * amount from the message (asking for it when it is missing) and uses the same recommendation and comparison
 * endpoints as before. Nothing here listens to audio.
 */
export function LaptopAdvisorScreen({ showBack = true }: { showBack?: boolean } = {}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const { width } = useWindowDimensions();
  const { bottom } = useSafeAreaInsets();
  const wide = width >= 600;
  const [keyboardOpen, setKeyboardOpen] = useState(() => Keyboard.isVisible());
  const atEnd = useRef(true);
  // The newest recommendations are anchored by their top so the assistant's intro stays readable above the cards.
  const focusId = useRef<string | null>(null);
  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow", () => setKeyboardOpen(true));
    const hide = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide", () => setKeyboardOpen(false));
    return () => { show.remove(); hide.remove(); };
  }, []);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [messages, setMessages] = useState<Message[]>([greeting()]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState<"recommending" | "asking" | null>(null);
  const [draft, setDraft] = useState<Draft>({ needs: "", budget: null });
  const [lastNeeds, setLastNeeds] = useState("");
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [budgetCap, setBudgetCap] = useState(DEFAULT_BUDGET_CAP);
  const [modelImages, setModelImages] = useState<Map<number, string>>(new Map());

  // The budget is capped at the price of the most expensive laptop that has stock.
  useEffect(() => {
    let active = true;
    Promise.all([getLaptopModels(), getLaptopUnits({ status: "disponible" })])
      .then(([models, units]) => {
        if (!active) return;
        setModelImages(new Map(models.flatMap((model) => (model.imageUrl ? [[model.id, model.imageUrl] as const] : []))));
        const stocked = new Set(units.map((unit) => unit.modelId));
        const prices = models.filter((model) => stocked.has(model.id)).map((model) => model.price);
        if (prices.length > 0) setBudgetCap(Math.ceil(Math.max(...prices)));
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const latest = useMemo(() => {
    for (let index = messages.length - 1; index >= 0; index--) {
      const message = messages[index];
      if (message.kind === "recommendations") return message;
    }
    return null;
  }, [messages]);
  const recommended = useMemo(() => latest?.models ?? [], [latest]);
  const lastMessage = messages[messages.length - 1];
  const orbState: OrbState = busy
    ? "thinking"
    : lastMessage.kind === "error"
      ? "error"
      : recommended.length > 0
        ? "done"
        : "idle";
  const isWelcome = messages.length === 1;

  const append = (message: NewMessage) => {
    const id = newId();
    if (message.kind === "recommendations") {
      focusId.current = id;
      atEnd.current = false;
    }
    setMessages((current) => [...current, { ...message, id } as Message]);
  };
  const say = (text: string, source?: "ai" | "rules") => append({ kind: "text", role: "assistant", text, source });

  const askBudget = (text: string) => append({ kind: "text", role: "assistant", text, asksBudget: true });

  const resetChat = () => {
    atEnd.current = true;
    setMessages([greeting()]);
    setInput("");
    setDraft({ needs: "", budget: null });
    setLastNeeds("");
    setSelectedIds([]);
  };

  const runRecommendation = async (budget: number, needs: string) => {
    setBusy("recommending");
    setSelectedIds([]);
    try {
      const result = await getLaptopRecommendations({
        budget,
        needs: needs.slice(0, NEEDS_LIMIT),
        software: null,
        minimumRamGb: null,
        minimumStorageGb: null,
        requiredGpu: null,
      });
      setLastNeeds(needs);
      setDraft({ needs: "", budget: null });
      const models = result.recommendations;
      if (models.length === 0) {
        setDraft({ needs, budget: null });
        askBudget(result.message || "No encontré laptops disponibles para esa solicitud. Prueba con otro presupuesto.");
        return;
      }
      append({ kind: "recommendations", models, note: result.message || null });
    } catch (error) {
      append({ kind: "error", text: getApiErrorMessage(error), budget, needs });
    } finally {
      setBusy(null);
    }
  };

  const askAboutModels = async (question: string) => {
    if (question.length > QUESTION_LIMIT) {
      say(`Tu pregunta es muy larga; resúmela en menos de ${QUESTION_LIMIT} caracteres.`);
      return;
    }
    const modelIds = selectedIds.length > 0 ? selectedIds : recommended.map((model) => model.modelId);
    setBusy("asking");
    try {
      const response = await compareLaptops({ modelIds, question, needs: lastNeeds || null });
      say(response.answer, response.usedAi ? "ai" : "rules");
    } catch (error) {
      say(getApiErrorMessage(error));
    } finally {
      setBusy(null);
    }
  };

  const send = async (raw: string) => {
    const text = raw.trim();
    if (!text || busy) return;
    atEnd.current = true;
    append({ kind: "text", role: "user", text });
    setInput("");

    const reading = parseBudget(text);
    const nothingPending = draft.needs === "" && draft.budget === null;
    // With models on screen, a message without an amount is a question about them.
    if (recommended.length > 0 && reading.amount === null && !reading.ambiguous && nothingPending) {
      await askAboutModels(text);
      return;
    }
    if (recommended.length === 0) {
      const budget = reading.ambiguous ? null : reading.amount ?? draft.budget;
      const validBudget = budget !== null && budget <= budgetCap;
      setBusy("asking");
      let turn: Awaited<ReturnType<typeof getAdvisorTurn>> = null;
      try {
        turn = await getAdvisorTurn(text, (draft.needs || lastNeeds).slice(0, NEEDS_LIMIT) || null, validBudget);
      } catch {
        // The catalog flow remains usable when the AI service is unavailable.
      } finally {
        setBusy(null);
      }
      if (turn) {
        const newNeeds = turn.needs || (hasInitialLaptopUse(text) ? text : null);
        const needs = [draft.needs || lastNeeds, newNeeds].filter(Boolean).join(" ").slice(0, NEEDS_LIMIT);
        setDraft({ needs, budget: validBudget ? budget : null });
        if (needs && !validBudget) {
          if (reading.ambiguous) {
            say(turn.answer, "ai");
            askBudget("Veo varias cifras en tu mensaje. Indica un solo presupuesto máximo en pesos.");
          } else if (budget !== null && budget > budgetCap) {
            say(turn.answer, "ai");
            askBudget(`Por ahora puedo recomendar modelos de hasta ${formatAdvisorPrice(budgetCap)}. Elige otro monto.`);
          } else {
            append({ kind: "text", role: "assistant", text: turn.answer, source: "ai", asksBudget: true });
          }
        } else {
          say(turn.answer, "ai");
        }
        if (needs && validBudget) await runRecommendation(budget, needs);
        return;
      }
    }

    const describesUse = draft.needs || lastNeeds ? hasUseDescription(text) : hasInitialLaptopUse(text);
    const needs = describesUse ? [draft.needs, text].filter(Boolean).join(" ") : draft.needs;
    const needsToUse = needs || lastNeeds;
    if (!needsToUse) {
      setDraft({ needs: "", budget: reading.amount ?? draft.budget });
      say("Puedo ayudarte a elegir una laptop. ¿Para qué la usarás? Por ejemplo: oficina, programación, videojuegos o diseño.");
      return;
    }
    if (reading.ambiguous) {
      setDraft({ needs: needsToUse, budget: null });
      askBudget("Veo varias cifras en tu mensaje. ¿Cuál es tu presupuesto máximo en pesos? Por ejemplo: 25,000.");
      return;
    }

    const budget = reading.amount ?? draft.budget;
    if (budget === null) {
      setDraft({ needs: needsToUse, budget: null });
      askBudget("¿Cuánto presupuesto tienes contemplado? Escríbelo en pesos, por ejemplo 25,000.");
      return;
    }
    if (budget > budgetCap) {
      setDraft({ needs, budget: null });
      askBudget(`Por ahora puedo recomendar modelos de hasta ${formatAdvisorPrice(budgetCap)}. ¿Con qué presupuesto quieres que busque?`);
      return;
    }
    await runRecommendation(budget, needsToUse);
  };

  const toggleSelected = (modelId: number) =>
    setSelectedIds((current) =>
      current.includes(modelId)
        ? current.filter((id) => id !== modelId)
        : current.length >= recommended.length
          ? current
          : [...current, modelId],
    );

  const chips = lastMessage.kind === "text" && lastMessage.asksBudget
    ? budgetChoices(budgetCap).map(amount => {
        const label = `$${amount.toLocaleString("en-US")}`;
        return { label, onPress: () => void send(label) };
      })
    : recommended.length >= 2
      ? QUESTION_CHIPS.map((label) => ({ label, onPress: () => void send(label) }))
      : recommended.length === 0
        ? USE_CHIPS.map((label) => ({
            label,
            onPress: () => setInput(`Necesito una laptop para ${label.toLowerCase()}`),
          }))
        : [];

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.screen}>
      <SafeAreaView edges={["top"]} style={styles.flex}>
        {keyboardOpen ? (
          <View style={[styles.compactHeader, wide && styles.wide]}>
            {showBack ? (
              <Pressable accessibilityRole="button" accessibilityLabel="Volver" onPress={() => router.back()} style={styles.compactBack}>
                <Ionicons name="arrow-back" size={22} color={colors.headerText} />
              </Pressable>
            ) : null}
            <AIOrb size={30} state={orbState} />
            <Text accessibilityRole="header" style={styles.compactTitle}>Asesor Caelestia</Text>
          </View>
        ) : (
          <BrandHeader action={null} onBack={showBack ? () => router.back() : undefined} soft={false} title="Asesor Caelestia" />
        )}
        <View style={styles.body}>
          {!keyboardOpen ? (
            <View style={[isWelcome ? styles.orbBig : styles.orbBar, wide && styles.wide]}>
              <AIOrb size={isWelcome ? 104 : 44} state={orbState} />
              {!isWelcome ? (
                <Pressable accessibilityRole="button" disabled={busy !== null} onPress={resetChat} style={({ pressed }) => [styles.newChat, pressed && styles.pressed]}>
                  <Ionicons name="refresh" size={16} color={colors.accentText} />
                  <Text style={styles.newChatText}>Nueva consulta</Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}

          <ScrollView
            ref={scrollRef}
            contentContainerStyle={[styles.list, wide && styles.wide]}
            style={styles.flex}
            keyboardShouldPersistTaps="handled"
            onScroll={({ nativeEvent: { contentOffset, contentSize, layoutMeasurement } }) => {
              atEnd.current = contentSize.height - contentOffset.y - layoutMeasurement.height < 48;
            }}
            scrollEventThrottle={16}
            onContentSizeChange={() => { if (atEnd.current) scrollRef.current?.scrollToEnd({ animated: false }); }}
            onLayout={() => { if (atEnd.current) scrollRef.current?.scrollToEnd({ animated: false }); }}
            showsVerticalScrollIndicator={false}
          >
            {messages.map((message) => {
              if (message.kind === "text") {
                return <ChatBubble key={message.id} role={message.role} source={message.source} text={message.text} />;
              }
              if (message.kind === "error") {
                return (
                  <View key={message.id} style={styles.errorBox}>
                    <ChatBubble role="assistant" text={`No pude generar las recomendaciones. ${message.text}`} />
                    <PrimaryButton
                      disabled={busy !== null}
                      icon="refresh"
                      label="Reintentar"
                      onPress={() => void runRecommendation(message.budget, message.needs)}
                      style={styles.retry}
                    />
                  </View>
                );
              }
              const isLatest = latest?.id === message.id;
              return (
                <View
                  key={message.id}
                  onLayout={({ nativeEvent: { layout } }) => {
                    if (focusId.current !== message.id) return;
                    focusId.current = null;
                    requestAnimationFrame(() =>
                      scrollRef.current?.scrollTo({ y: Math.max(layout.y - spacing.sm, 0), animated: true }),
                    );
                  }}
                  style={styles.cards}
                >
                  <ChatBubble
                    role="assistant"
                    text={`${message.note ? `${message.note} ` : ""}Esto es lo que encontré. Toca un modelo para ver su detalle${
                      isLatest && message.models.length > 1 ? " o mantenlo presionado para seleccionarlo y compararlo" : ""
                    }.`}
                  />
                  {message.models.map((model) => (
                    <RecommendationCard
                      key={model.modelId}
                      imageUri={modelImages.get(model.modelId)}
                      model={model}
                      onOpen={() => {
                        // Start hiding the keyboard before navigating so it does not linger and vanish abruptly.
                        Keyboard.dismiss();
                        router.push({ pathname: "/models/[id]", params: { id: String(model.modelId) } });
                      }}
                      onToggleSelect={() => (isLatest ? toggleSelected(model.modelId) : undefined)}
                      selected={isLatest && selectedIds.includes(model.modelId)}
                    />
                  ))}
                  {isLatest && selectedIds.length >= 2 ? (
                    <ComparisonTable models={message.models.filter((model) => selectedIds.includes(model.modelId))} />
                  ) : null}
                </View>
              );
            })}
            {busy ? (
              <View style={styles.thinking}>
                <ActivityIndicator color={colors.primary} />
                <Text style={styles.thinkingText}>
                  {busy === "recommending" ? "Analizando el catálogo…" : "El asesor está analizando…"}
                </Text>
              </View>
            ) : null}
          </ScrollView>

          <View style={[styles.footer, wide && styles.wide, { paddingBottom: keyboardOpen ? 4 : Math.max(spacing.md, showBack ? bottom : 0) }]}>
            {isWelcome && !keyboardOpen ? (
              <View style={styles.privacy}>
                <Ionicons name="information-circle-outline" size={18} color={colors.primary} />
                <Text style={styles.privacyText}>
                  No incluyas nombres, correos ni teléfonos. El texto de la consulta puede enviarse al servicio de IA.
                </Text>
              </View>
            ) : null}
            <ChatComposer
              busy={busy !== null}
              chips={keyboardOpen ? [] : chips}
              maxLength={NEEDS_LIMIT}
              onChangeText={setInput}
              onSend={() => void send(input)}
              value={input}
            />
          </View>
        </View>
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

const createStyles = (colors: ColorTokens) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.headerBackground },
    flex: { flex: 1 },
    body: {
      flex: 1,
      overflow: "hidden",
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      backgroundColor: colors.screenBackground,
    },
    wide: { width: "100%", maxWidth: 860, alignSelf: "center" },
    compactHeader: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
    compactBack: { minWidth: 48, minHeight: 48, alignItems: "center", justifyContent: "center" },
    compactTitle: { flex: 1, color: colors.headerText, fontSize: 16, fontWeight: "800" },
    orbBig: { alignItems: "center", paddingTop: spacing.lg, paddingBottom: spacing.sm },
    orbBar: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "flex-start",
      gap: spacing.sm,
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.sm,
    },
    newChat: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      minHeight: 48,
      paddingHorizontal: spacing.md,
      borderRadius: 20,
      backgroundColor: colors.blueBackground,
    },
    newChatText: { color: colors.accentText, fontSize: 13, fontWeight: "800" },
    pressed: { opacity: 0.75 },
    list: { gap: spacing.md, padding: spacing.lg },
    cards: { gap: spacing.md },
    errorBox: { gap: spacing.sm },
    retry: {
      alignSelf: "flex-start",
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      minHeight: 44,
      marginLeft: 38,
      paddingHorizontal: spacing.md,
      borderRadius: 22,
      backgroundColor: colors.primary,
    },
    thinking: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginLeft: 38 },
    thinkingText: { color: colors.muted, fontSize: 13 },
    footer: {
      gap: spacing.sm,
      paddingHorizontal: spacing.md,
      paddingTop: spacing.sm,
      paddingBottom: spacing.md,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      backgroundColor: colors.surface,
    },
    privacy: { flexDirection: "row", alignItems: "flex-start", gap: 6 },
    privacyText: { flex: 1, color: colors.muted, fontSize: 11, lineHeight: 15 },
  });
