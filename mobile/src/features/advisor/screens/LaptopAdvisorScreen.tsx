import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { getApiErrorMessage } from "../../../shared/api/client";
import {
  compareLaptops,
  getLaptopRecommendations,
  type RecommendedLaptop,
} from "../../../shared/api/advisorApi";
import { getLaptopModels, getLaptopUnits } from "../../../shared/api/inventoryApi";
import { spacing } from "../../../shared/config/theme";
import { useColors, useThemedStyles, type ColorTokens } from "../../../shared/config/ThemeProvider";
import { BrandHeader } from "../../inventory/components/HomeDashboardUI";
import { formatPrice } from "../../sales/utils/formatPrice";
import { AIOrb, type OrbState } from "../components/AIOrb";
import { ChatBubble } from "../components/ChatBubble";
import { ChatComposer } from "../components/ChatComposer";
import { ComparisonTable } from "../components/ComparisonTable";
import { RecommendationCard } from "../components/RecommendationCard";
import { hasUseDescription, mentionedBrands, parseBudget } from "../utils/advisorText";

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
  | { id: string; kind: "text"; role: "assistant" | "user"; text: string; source?: "ai" | "rules" }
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
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [messages, setMessages] = useState<Message[]>([greeting()]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState<"recommending" | "asking" | null>(null);
  const [draft, setDraft] = useState<Draft>({ needs: "", budget: null });
  const [lastNeeds, setLastNeeds] = useState("");
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [budgetCap, setBudgetCap] = useState(DEFAULT_BUDGET_CAP);
  const [brandNames, setBrandNames] = useState<string[]>([]);
  const [modelImages, setModelImages] = useState<Map<number, string>>(new Map());

  // The budget is capped at the price of the most expensive laptop that has stock.
  useEffect(() => {
    let active = true;
    Promise.all([getLaptopModels(), getLaptopUnits({ status: "disponible" })])
      .then(([models, units]) => {
        if (!active) return;
        setModelImages(new Map(models.flatMap((model) => (model.imageUrl ? [[model.id, model.imageUrl] as const] : []))));
        setBrandNames([...new Set(models.map((model) => model.brandName))]);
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

  const append = (message: NewMessage) =>
    setMessages((current) => [...current, { ...message, id: newId() } as Message]);
  const say = (text: string, source?: "ai" | "rules") => append({ kind: "text", role: "assistant", text, source });

  const resetChat = () => {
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
        say(result.message || "No encontré laptops disponibles para esa solicitud. Prueba con otro presupuesto.");
        return;
      }
      const missingBrands = mentionedBrands(needs, brandNames).filter(
        (brand) => !models.some((model) => model.brandName.toLowerCase() === brand.toLowerCase()),
      );
      const brandNote =
        missingBrands.length > 0
          ? `No encontré modelos ${missingBrands.join(", ")} disponibles dentro de ${formatPrice(budget)}; te muestro las mejores opciones disponibles.`
          : null;
      const note = [result.message, brandNote].filter(Boolean).join(" ") || null;
      append({ kind: "recommendations", models, note });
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
    append({ kind: "text", role: "user", text });
    setInput("");

    const reading = parseBudget(text);
    const nothingPending = draft.needs === "" && draft.budget === null;
    // With models on screen, a message without an amount is a question about them.
    if (recommended.length > 0 && reading.amount === null && !reading.ambiguous && nothingPending) {
      await askAboutModels(text);
      return;
    }
    if (reading.ambiguous) {
      say("Veo varias cifras en tu mensaje. ¿Cuál es tu presupuesto máximo en pesos? Por ejemplo: 25,000.");
      return;
    }

    const budget = reading.amount ?? draft.budget;
    const needs = hasUseDescription(text) ? [draft.needs, text].filter(Boolean).join(" ") : draft.needs;
    if (budget === null) {
      setDraft({ needs, budget: null });
      say("¿Cuánto presupuesto tienes contemplado? Escríbelo en pesos, por ejemplo 25,000.");
      return;
    }
    if (budget > budgetCap) {
      setDraft({ needs, budget: null });
      say(`Por ahora puedo recomendar modelos de hasta ${formatPrice(budgetCap)}. ¿Con qué presupuesto quieres que busque?`);
      return;
    }
    const needsToUse = needs || lastNeeds;
    if (!needsToUse) {
      setDraft({ needs: "", budget });
      say("¿Para qué usarás la laptop? Por ejemplo: oficina, programación, videojuegos o diseño.");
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

  const chips =
    recommended.length >= 2
      ? QUESTION_CHIPS.map((label) => ({ label, onPress: () => void send(label) }))
      : recommended.length === 0
        ? USE_CHIPS.map((label) => ({
            label,
            onPress: () => setInput(`Necesito una laptop para ${label.toLowerCase()}`),
          }))
        : [];

  return (
    <SafeAreaView edges={["top"]} style={styles.screen}>
      <BrandHeader
        action={null}
        onBack={showBack ? () => router.back() : undefined}
        soft={false}
        title="Asesor Caelestia"
      />
      <View style={styles.body}>
        <KeyboardAvoidingView behavior="padding" style={styles.flex}>
          <View style={isWelcome ? styles.orbBig : styles.orbBar}>
            <AIOrb size={isWelcome ? 120 : 52} state={orbState} />
            {!isWelcome ? (
              <Pressable
                accessibilityRole="button"
                onPress={resetChat}
                style={({ pressed }) => [styles.newChat, pressed && styles.pressed]}
              >
                <Ionicons name="refresh" size={16} color={colors.primary} />
                <Text style={styles.newChatText}>Nueva consulta</Text>
              </Pressable>
            ) : null}
          </View>

          <ScrollView
            ref={scrollRef}
            contentContainerStyle={styles.list}
            keyboardShouldPersistTaps="handled"
            onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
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
                    <Pressable
                      accessibilityRole="button"
                      disabled={busy !== null}
                      onPress={() => void runRecommendation(message.budget, message.needs)}
                      style={({ pressed }) => [styles.retry, pressed && styles.pressed]}
                    >
                      <Ionicons name="refresh" size={18} color={colors.onPrimary} />
                      <Text style={styles.retryText}>Reintentar</Text>
                    </Pressable>
                  </View>
                );
              }
              const isLatest = latest?.id === message.id;
              return (
                <View key={message.id} style={styles.cards}>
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
                      onOpen={() => router.push({ pathname: "/models/[id]", params: { id: String(model.modelId) } })}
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

          <View style={styles.footer}>
            <View style={styles.privacy}>
              <Ionicons name="information-circle-outline" size={18} color={colors.primary} />
              <Text style={styles.privacyText}>
                No incluyas nombres, correos ni teléfonos. Solo se envían necesidades y presupuesto; nunca números de
                serie ni datos de cuenta.
              </Text>
            </View>
            <ChatComposer
              busy={busy !== null}
              chips={chips}
              maxLength={NEEDS_LIMIT}
              onChangeText={setInput}
              onSend={() => void send(input)}
              value={input}
            />
          </View>
        </KeyboardAvoidingView>
      </View>
    </SafeAreaView>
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
    orbBig: { alignItems: "center", paddingTop: spacing.lg, paddingBottom: spacing.sm },
    orbBar: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.sm,
    },
    newChat: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      minHeight: 40,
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
    retryText: { color: colors.onPrimary, fontSize: 14, fontWeight: "800" },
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
