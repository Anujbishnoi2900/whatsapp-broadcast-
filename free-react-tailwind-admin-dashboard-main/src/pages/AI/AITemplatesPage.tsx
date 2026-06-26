import { useState } from "react";
import toast from "react-hot-toast";
import PageMeta from "../../components/common/PageMeta";
import PageBreadCrumb from "../../components/common/PageBreadCrumb";
import Button from "../../components/ui/button/Button";
import Label from "../../components/form/Label";
import Input from "../../components/form/input/InputField";
import Select from "../../components/form/Select";
import Badge from "../../components/ui/badge/Badge";
import api from "../../lib/api";

interface GeneratedTemplate {
  name: string;
  body: string;
  variables: string[];
}

interface ScoreResult {
  score: number;
  level: "safe" | "caution" | "high_risk";
  flags: string[];
  suggestions: string[];
}

const SCORE_COLOR: Record<string, "success" | "warning" | "error"> = {
  safe: "success", caution: "warning", high_risk: "error",
};
const SCORE_LABEL: Record<string, string> = {
  safe: "✅ Safe", caution: "⚠️ Caution", high_risk: "🔴 High Risk",
};

export default function AITemplatesPage() {
  const [goal, setGoal]     = useState("");
  const [tone, setTone]     = useState("formal");
  const [language, setLanguage] = useState("english");
  const [context, setContext] = useState("");
  const [generating, setGenerating] = useState(false);
  const [variants, setVariants] = useState<GeneratedTemplate[]>([]);

  // Score tab
  const [scoreText, setScoreText] = useState("");
  const [scoring, setScoring]     = useState(false);
  const [scoreResult, setScoreResult] = useState<ScoreResult | null>(null);

  const [activeTab, setActiveTab] = useState<"generate" | "score">("generate");

  const [saving, setSaving]     = useState<number | null>(null);

  const handleGenerate = async () => {
    if (!goal.trim()) { toast.error("Please describe your message goal"); return; }
    setGenerating(true);
    setVariants([]);
    try {
      const res = await api.post<{ data: GeneratedTemplate[] }>("/ai/templates/generate", {
        goal, tone, language, context,
      });
      setVariants(res.data.data);
      toast.success(`${res.data.data.length} templates generated!`);
    } catch (err: unknown) {
      const e = (err as { response?: { data?: { error?: string; upgrade?: boolean } } });
      if (e.response?.data?.upgrade) {
        toast.error("Generation limit reached. Upgrade your plan for more.");
      } else {
        toast.error(e.response?.data?.error || "Failed to generate templates");
      }
    } finally { setGenerating(false); }
  };

  const handleSaveTemplate = async (variant: GeneratedTemplate, index: number) => {
    setSaving(index);
    try {
      await api.post("/templates", { name: variant.name, body: variant.body });
      toast.success(`"${variant.name}" saved to templates!`);
    } catch { toast.error("Failed to save template"); }
    finally { setSaving(null); }
  };

  const handleScore = async () => {
    if (!scoreText.trim()) { toast.error("Enter a message to score"); return; }
    setScoring(true);
    try {
      const res = await api.post<{ data: ScoreResult }>("/ai/messages/score", { text: scoreText });
      setScoreResult(res.data.data);
    } catch { toast.error("Failed to score message"); }
    finally { setScoring(false); }
  };

  const toneOptions = [
    { value: "formal", label: "Formal" },
    { value: "casual", label: "Casual" },
    { value: "urgent", label: "Urgent" },
    { value: "friendly", label: "Friendly" },
  ];
  const languageOptions = [
    { value: "english", label: "English" },
    { value: "hindi", label: "Hindi" },
    { value: "hinglish", label: "Hinglish" },
  ];

  return (
    <>
      <PageMeta title="AI Templates | WhatsApp Messaging" description="Generate AI-powered message templates" />
      <PageBreadCrumb pageTitle="AI Template Tools" />

      <div className="max-w-4xl space-y-6">
        {/* Tabs */}
        <div className="flex gap-2">
          <button onClick={() => setActiveTab("generate")}
            className={`px-5 py-2 rounded-xl text-sm font-medium transition-colors ${
              activeTab === "generate" ? "bg-brand-500 text-white" : "bg-white dark:bg-white/[0.03] border border-gray-200 dark:border-gray-800 text-gray-600 dark:text-gray-400"
            }`}>
            ✨ Generate Templates
          </button>
          <button onClick={() => setActiveTab("score")}
            className={`px-5 py-2 rounded-xl text-sm font-medium transition-colors ${
              activeTab === "score" ? "bg-brand-500 text-white" : "bg-white dark:bg-white/[0.03] border border-gray-200 dark:border-gray-800 text-gray-600 dark:text-gray-400"
            }`}>
            🛡️ Score Message
          </button>
        </div>

        {/* Generate Tab */}
        {activeTab === "generate" && (
          <div className="space-y-6">
            <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-white/[0.03] p-6 space-y-5">
              <h3 className="font-semibold text-gray-800 dark:text-white/90">Describe your message</h3>
              <div>
                <Label>Message Goal *</Label>
                <Input
                  placeholder="e.g. Fee reminder for June, Exam schedule announcement, Admission open notification"
                  value={goal}
                  onChange={(e) => setGoal(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label>Tone</Label>
                  <Select options={toneOptions} placeholder="Select tone" onChange={setTone} defaultValue="formal" />
                </div>
                <div>
                  <Label>Language</Label>
                  <Select options={languageOptions} placeholder="Select language" onChange={setLanguage} defaultValue="english" />
                </div>
              </div>
              <div>
                <Label>Additional Context (optional)</Label>
                <Input
                  placeholder="e.g. Amount: ₹5000, Due date: 30th June, Institute name: XYZ Academy"
                  value={context}
                  onChange={(e) => setContext(e.target.value)}
                />
              </div>
              <Button onClick={handleGenerate} disabled={generating}>
                {generating ? "Generating 3 variants..." : "✨ Generate Templates"}
              </Button>
            </div>

            {/* Generated Variants */}
            {variants.length > 0 && (
              <div className="space-y-4">
                <h3 className="font-semibold text-gray-800 dark:text-white/90">
                  {variants.length} Generated Variants — Click Save to add to your templates
                </h3>
                {variants.map((v, i) => (
                  <div key={i} className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-white/[0.03] p-5">
                    <div className="flex items-start justify-between gap-4 mb-3">
                      <div>
                        <h4 className="font-medium text-gray-800 dark:text-white/90">{v.name}</h4>
                        <div className="flex flex-wrap gap-1 mt-1">
                          {v.variables.map((variable) => (
                            <Badge key={variable} color="primary" size="sm" variant="light">{`{{${variable}}}`}</Badge>
                          ))}
                        </div>
                      </div>
                      <Button size="sm" onClick={() => handleSaveTemplate(v, i)} disabled={saving === i}>
                        {saving === i ? "Saving..." : "Save Template"}
                      </Button>
                    </div>
                    <div className="rounded-xl bg-gray-50 dark:bg-gray-800 p-3 text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap">
                      {v.body}
                    </div>
                    <p className="text-xs text-gray-400 mt-2">{v.body.length} characters</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Score Tab */}
        {activeTab === "score" && (
          <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-white/[0.03] p-6 space-y-5">
            <div>
              <h3 className="font-semibold text-gray-800 dark:text-white/90 mb-1">Message Safety Score</h3>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Check if your message might be flagged by WhatsApp before sending to hundreds of contacts.
              </p>
            </div>
            <div>
              <Label>Message Text *</Label>
              <textarea
                value={scoreText}
                onChange={(e) => setScoreText(e.target.value)}
                rows={5}
                placeholder="Paste your message here to check its spam score..."
                className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 px-3 py-2 text-sm text-gray-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
              <p className="text-xs text-gray-400 mt-1">{scoreText.length} characters</p>
            </div>
            <Button onClick={handleScore} disabled={scoring}>
              {scoring ? "Analysing..." : "🛡️ Check Safety Score"}
            </Button>

            {scoreResult && (
              <div className="space-y-4 pt-2">
                {/* Score Gauge */}
                <div className={`rounded-xl p-5 ${
                  scoreResult.level === "safe" ? "bg-success-50 dark:bg-success-500/10 border border-success-200 dark:border-success-500/20" :
                  scoreResult.level === "caution" ? "bg-warning-50 dark:bg-warning-500/10 border border-warning-200 dark:border-warning-500/20" :
                  "bg-error-50 dark:bg-error-500/10 border border-error-200 dark:border-error-500/20"
                }`}>
                  <div className="flex items-center gap-4">
                    <div className="text-center">
                      <div className="text-4xl font-bold text-gray-800 dark:text-white">{scoreResult.score}</div>
                      <div className="text-xs text-gray-500 dark:text-gray-400">/ 100</div>
                    </div>
                    <div>
                      <Badge color={SCORE_COLOR[scoreResult.level]} size="sm">{SCORE_LABEL[scoreResult.level]}</Badge>
                      <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                        {scoreResult.level === "safe" ? "This message looks clean and safe to send." :
                         scoreResult.level === "caution" ? "This message has some patterns that may reduce delivery." :
                         "This message is likely to be flagged by WhatsApp. Edit before sending."}
                      </p>
                    </div>
                  </div>
                </div>

                {scoreResult.flags.length > 0 && (
                  <div>
                    <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Issues detected:</p>
                    <ul className="space-y-1.5">
                      {scoreResult.flags.map((f, i) => (
                        <li key={i} className="flex items-start gap-2 text-sm text-error-600 dark:text-error-400">
                          <span>⚠️</span><span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {scoreResult.suggestions.length > 0 && (
                  <div>
                    <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Suggestions:</p>
                    <ul className="space-y-1.5">
                      {scoreResult.suggestions.map((s, i) => (
                        <li key={i} className="flex items-start gap-2 text-sm text-gray-600 dark:text-gray-400">
                          <span>→</span><span>{s}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
}
