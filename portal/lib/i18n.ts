import type { Decision, Evidence, Route } from "./types";

export const LOCALES = ["fr", "en", "ar", "ary"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "fr";
export const LOCALE_COOKIE = "arbitra-locale";

export const LOCALE_META: Record<Locale, { label: string; short: string; dir: "ltr" | "rtl"; intl: string }> = {
  fr: { label: "Français", short: "FR", dir: "ltr", intl: "fr-FR" },
  en: { label: "English", short: "EN", dir: "ltr", intl: "en-GB" },
  ar: { label: "العربية", short: "عربية", dir: "rtl", intl: "ar-MA" },
  ary: { label: "الدارجة", short: "دارجة", dir: "rtl", intl: "ar-MA" },
};

export function normalizeLocale(value: string | null | undefined): Locale {
  if (value && (LOCALES as readonly string[]).includes(value)) return value as Locale;
  return DEFAULT_LOCALE;
}

export function isRtl(locale: Locale): boolean {
  return LOCALE_META[locale].dir === "rtl";
}

export interface Messages {
  appDescription: string;
  languageLabel: string;
  themeToLight: string;
  themeToDark: string;
  signOut: string;
  roleReviewer: string;
  roleViewer: string;
  signin: {
    pageTitle: string;
    heading: string;
    subtitle: string;
    trustBadge: string;
    cta: string;
    demoTitle: string;
    demoSubtitle: string;
  };
  queues: Record<"fraud_review" | "human_review" | "automatic" | "reviewed", { label: string; short: string; empty: string }>;
  queueNavAria: string;
  dossierCount: (n: number) => string;
  table: {
    claim: string;
    proposal: string;
    fraudScore: string;
    suggestedAmount: string;
    received: string;
    openAria: string;
  };
  pager: {
    aria: string;
    previous: string;
    next: string;
    pageOf: (page: number, total: number) => string;
  };
  routeLabel: Record<Route, string>;
  decisionLabel: Record<Decision, string>;
  fraudThresholdTitle: (pct: number) => string;
  claim: {
    fallbackTitle: string;
    backToQueue: string;
    policyPrefix: string;
    incidentOf: (date: string) => string;
    receivedOn: (dt: string) => string;
    failedAnalysis: (err: string) => string;
    unknownError: string;
    pendingAnalysis: string;
    proposalTitle: string;
    decisionMetric: string;
    amountMetric: string;
    fraudMetric: string;
    basisTitle: string;
    basisAria: string;
    signalsTitle: string;
    evidencesTitle: string;
    citedBadge: string;
    reliability: (pct: number) => string;
    openFile: (name: string) => string;
    photoAlt: (name: string) => string;
    traceTitle: string;
    traceFailed: string;
    tracePartial: string;
    letterTitle: string;
  };
  sourceGroups: Record<Evidence["source_type"], string>;
  fixedEvidenceLabels: Record<string, string>;
  pdfEvidenceLabels: Record<string, string>;
  imageErrorLabel: string;
  imageDamageLabel: string;
  audioLabel: string;
  clauseFallback: string;
  steps: Record<string, string>;
  zones: Record<string, string>;
  review: {
    title: string;
    decisionCount: (n: number) => string;
    historyAria: string;
    readOnly: string;
    outcomeLabel: string;
    decisionAria: string;
    covered: string;
    notCovered: string;
    amountLabel: string;
    amountHelp: string;
    resetAmountChip: (formatted: string) => string;
    reasonLabel: string;
    reasonHelp: string;
    submit: string;
    submitting: string;
    errChooseDecision: string;
    errAmountRequired: string;
    errReasonShort: string;
    errGeneric: string;
    errNotSavedPrefix: string;
    savedOk: string;
  };
}

const DICTIONARY: Record<Locale, Messages> = {
  fr: {
    appDescription: "Portail de revue des sinistres",
    languageLabel: "Langue",
    themeToLight: "Passer en thème clair",
    themeToDark: "Passer en thème sombre",
    signOut: "Se déconnecter",
    roleReviewer: "Gestionnaire",
    roleViewer: "Lecture seule",
    signin: {
      pageTitle: "Connexion",
      heading: "Portail de revue des sinistres",
      subtitle:
        "Connectez-vous avec le compte de votre compagnie pour examiner les dossiers, vérifier les preuves citées et enregistrer vos décisions.",
      trustBadge: "Authentification SSO · Accès strictement isolé par assureur",
      cta: "Se connecter avec votre compte",
      demoTitle: "Comptes de démonstration",
      demoSubtitle: "Assureurs et dossiers fictifs, remis à zéro à chaque redémarrage.",
    },
    queues: {
      fraud_review: {
        label: "Fraude à examiner",
        short: "Fraude",
        empty: "Aucun dossier suspect à examiner. Les nouveaux signalements apparaîtront ici.",
      },
      human_review: {
        label: "Revue humaine",
        short: "Revue",
        empty: "Aucun dossier en attente de revue. Les dossiers incomplets ou ambigus apparaîtront ici.",
      },
      automatic: {
        label: "Décidés automatiquement",
        short: "Auto",
        empty: "Aucun dossier décidé automatiquement pour l'instant.",
      },
      reviewed: {
        label: "Traités",
        short: "Traités",
        empty: "Aucun dossier traité. Les décisions que vous enregistrez apparaîtront ici.",
      },
    },
    queueNavAria: "Files de dossiers",
    dossierCount: (n) => `${n} dossier${n > 1 ? "s" : ""}`,
    table: {
      claim: "Dossier",
      proposal: "Proposition",
      fraudScore: "Score de fraude",
      suggestedAmount: "Montant proposé",
      received: "Reçu",
      openAria: "Ouvrir",
    },
    pager: {
      aria: "Pagination",
      previous: "Précédent",
      next: "Suivant",
      pageOf: (page, total) => `Page ${page} sur ${total}`,
    },
    routeLabel: {
      fraud_review: "Revue fraude",
      human_review: "Revue humaine",
      automatic: "Automatique",
    },
    decisionLabel: {
      covered: "Couvert",
      not_covered: "Non couvert",
      undetermined: "À décider",
    },
    fraudThresholdTitle: (pct) => `Seuil revue fraude : ${pct} %`,
    claim: {
      fallbackTitle: "Dossier",
      backToQueue: "Retour à la file",
      policyPrefix: "Police",
      incidentOf: (date) => `, sinistre du ${date}`,
      receivedOn: (dt) => `, reçu le ${dt}`,
      failedAnalysis: (err) =>
        `L'analyse a échoué : ${err}. Relancez-la depuis l'API ou contactez le support.`,
      unknownError: "erreur inconnue",
      pendingAnalysis: "Analyse en cours. Actualisez la page dans quelques secondes.",
      proposalTitle: "Proposition d'Arbitra",
      decisionMetric: "Décision",
      amountMetric: "Montant proposé",
      fraudMetric: "Score de fraude",
      basisTitle: "Sur quoi repose cette proposition",
      basisAria: "Preuves et clauses citées",
      signalsTitle: "Signaux relevés",
      evidencesTitle: "Preuves du dossier",
      citedBadge: "Citée",
      reliability: (pct) => `Fiabilité ${pct} %`,
      openFile: (name) => `ouvrir ${name}`,
      photoAlt: (name) => `Photo ${name}`,
      traceTitle: "Déroulé de l'analyse",
      traceFailed: "Échec",
      tracePartial: "Partiel",
      letterTitle: "Projet de lettre à l'assuré",
    },
    sourceGroups: {
      form: "Déclaration",
      image: "Photos",
      pdf: "Devis",
      audio: "Audio",
      contract: "Contrat",
    },
    fixedEvidenceLabels: {
      "ev-form-incident-date": "Date du sinistre déclarée",
      "ev-form-incident-type": "Nature du sinistre",
      "ev-form-estimated-amount": "Montant déclaré",
      "ev-form-missing-attachments": "Pièces manquantes",
      "ev-policy-coverage": "Garanties de la police",
      "ev-policy-not-found": "Police introuvable",
    },
    pdfEvidenceLabels: {
      "ev-pdf-estimate-amount": "Montant du devis",
      "ev-pdf-estimate-date": "Date du devis",
      "ev-pdf-repair-zone": "Zone réparée selon le devis",
      "ev-pdf-error": "Devis inexploitable",
    },
    imageErrorLabel: "Photo inexploitable",
    imageDamageLabel: "Photo du dommage",
    audioLabel: "Enregistrement de la déclaration",
    clauseFallback: "Clause",
    steps: {
      intake: "Réception du dossier",
      form_agent: "Lecture de la déclaration",
      policy_loader: "Chargement de la police",
      image_agent: "Analyse des photos",
      document_agent: "Lecture du devis",
      audio_agent: "Analyse audio",
      contract_rag: "Recherche des clauses",
      consistency: "Contrôle de cohérence",
      fraud: "Score de fraude",
      arbiter: "Décision",
    },
    zones: {
      front_bumper: "pare-chocs avant",
      front_left: "avant gauche",
      front_right: "avant droit",
      rear: "arrière",
      windshield: "pare-brise",
      engine: "moteur",
      multi_zone: "plusieurs zones",
      unknown: "zone inconnue",
    },
    review: {
      title: "Votre décision",
      decisionCount: (n) => `${n} décision${n > 1 ? "s" : ""}`,
      historyAria: "Historique des décisions",
      readOnly: "Votre compte permet de consulter les dossiers, pas d'enregistrer une décision.",
      outcomeLabel: "Issue du dossier",
      decisionAria: "Décision",
      covered: "Couvert",
      notCovered: "Non couvert",
      amountLabel: "Montant à indemniser",
      amountHelp: "Montant proposé après déduction de la franchise.",
      resetAmountChip: (formatted) => `Reprendre ${formatted}`,
      reasonLabel: "Motif de la décision",
      reasonHelp: "Conservé dans l'historique d'audit du dossier.",
      submit: "Enregistrer la décision",
      submitting: "Enregistrement…",
      errChooseDecision: "Choisissez Couvert ou Non couvert.",
      errAmountRequired: "Indiquez le montant à indemniser.",
      errReasonShort: "Expliquez votre décision en une phrase au moins.",
      errGeneric: "La décision n'a pas pu être enregistrée.",
      errNotSavedPrefix: "Décision non enregistrée :",
      savedOk: "Décision enregistrée.",
    },
  },

  en: {
    appDescription: "Claims review portal",
    languageLabel: "Language",
    themeToLight: "Switch to light theme",
    themeToDark: "Switch to dark theme",
    signOut: "Sign out",
    roleReviewer: "Claim Handler",
    roleViewer: "Read-only",
    signin: {
      pageTitle: "Sign in",
      heading: "Claims Review Portal",
      subtitle:
        "Sign in with your insurer account to inspect incoming claims, verify cited evidence and clauses, and record your decisions.",
      trustBadge: "SSO authentication · Strict per-insurer isolation",
      cta: "Sign in with your account",
      demoTitle: "Demo accounts",
      demoSubtitle: "Fictional insurers and claims, reset on every restart.",
    },
    queues: {
      fraud_review: {
        label: "Fraud review",
        short: "Fraud",
        empty: "No suspicious claims to review. Flagged cases will appear here.",
      },
      human_review: {
        label: "Human review",
        short: "Review",
        empty: "No claims waiting for review. Incomplete or ambiguous cases will appear here.",
      },
      automatic: {
        label: "Auto-decided",
        short: "Auto",
        empty: "No automatically decided claims yet.",
      },
      reviewed: {
        label: "Reviewed",
        short: "Reviewed",
        empty: "No reviewed claims yet. Decisions you record will appear here.",
      },
    },
    queueNavAria: "Claim queues",
    dossierCount: (n) => `${n} claim${n !== 1 ? "s" : ""}`,
    table: {
      claim: "Claim",
      proposal: "Proposal",
      fraudScore: "Fraud score",
      suggestedAmount: "Suggested amount",
      received: "Received",
      openAria: "Open",
    },
    pager: {
      aria: "Pagination",
      previous: "Previous",
      next: "Next",
      pageOf: (page, total) => `Page ${page} of ${total}`,
    },
    routeLabel: {
      fraud_review: "Fraud review",
      human_review: "Human review",
      automatic: "Automatic",
    },
    decisionLabel: {
      covered: "Covered",
      not_covered: "Not covered",
      undetermined: "Needs decision",
    },
    fraudThresholdTitle: (pct) => `Fraud review threshold: ${pct}%`,
    claim: {
      fallbackTitle: "Claim",
      backToQueue: "Back to queue",
      policyPrefix: "Policy",
      incidentOf: (date) => `, incident on ${date}`,
      receivedOn: (dt) => `, received ${dt}`,
      failedAnalysis: (err) =>
        `Analysis failed: ${err}. Reprocess it via the API or contact support.`,
      unknownError: "unknown error",
      pendingAnalysis: "Analysis in progress. Refresh in a few seconds.",
      proposalTitle: "Arbitra's proposal",
      decisionMetric: "Decision",
      amountMetric: "Suggested payout",
      fraudMetric: "Fraud score",
      basisTitle: "Supporting evidence & clauses",
      basisAria: "Cited evidence and contract clauses",
      signalsTitle: "Detected signals",
      evidencesTitle: "Claim evidence",
      citedBadge: "Cited",
      reliability: (pct) => `Confidence ${pct}%`,
      openFile: (name) => `open ${name}`,
      photoAlt: (name) => `Photo ${name}`,
      traceTitle: "Pipeline trace",
      traceFailed: "Failed",
      tracePartial: "Partial",
      letterTitle: "Draft letter to policyholder",
    },
    sourceGroups: {
      form: "Declaration",
      image: "Photos",
      pdf: "Repair estimate",
      audio: "Audio",
      contract: "Contract",
    },
    fixedEvidenceLabels: {
      "ev-form-incident-date": "Declared incident date",
      "ev-form-incident-type": "Incident type",
      "ev-form-estimated-amount": "Declared amount",
      "ev-form-missing-attachments": "Missing attachments",
      "ev-policy-coverage": "Policy coverages",
      "ev-policy-not-found": "Policy not found",
    },
    pdfEvidenceLabels: {
      "ev-pdf-estimate-amount": "Estimate total",
      "ev-pdf-estimate-date": "Estimate date",
      "ev-pdf-repair-zone": "Repair zone on estimate",
      "ev-pdf-error": "Unreadable estimate",
    },
    imageErrorLabel: "Unusable photo",
    imageDamageLabel: "Damage photo",
    audioLabel: "Recorded statement",
    clauseFallback: "Clause",
    steps: {
      intake: "Claim intake",
      form_agent: "Declaration parsing",
      policy_loader: "Policy lookup",
      image_agent: "Photo analysis",
      document_agent: "Estimate OCR",
      audio_agent: "Audio analysis",
      contract_rag: "Clause retrieval",
      consistency: "Consistency check",
      fraud: "Fraud scoring",
      arbiter: "Decision",
    },
    zones: {
      front_bumper: "front bumper",
      front_left: "front left",
      front_right: "front right",
      rear: "rear",
      windshield: "windshield",
      engine: "engine",
      multi_zone: "multiple zones",
      unknown: "unknown zone",
    },
    review: {
      title: "Your decision",
      decisionCount: (n) => `${n} decision${n !== 1 ? "s" : ""}`,
      historyAria: "Decision history",
      readOnly: "Your account can view claims, but cannot record decisions.",
      outcomeLabel: "Claim outcome",
      decisionAria: "Decision",
      covered: "Covered",
      notCovered: "Not covered",
      amountLabel: "Payout amount",
      amountHelp: "Suggested payout after deductible.",
      resetAmountChip: (formatted) => `Use ${formatted}`,
      reasonLabel: "Decision rationale",
      reasonHelp: "Stored in the claim's audit history.",
      submit: "Record decision",
      submitting: "Saving…",
      errChooseDecision: "Choose Covered or Not covered.",
      errAmountRequired: "Enter the payout amount.",
      errReasonShort: "Explain your decision in at least one sentence.",
      errGeneric: "The decision could not be saved.",
      errNotSavedPrefix: "Decision not saved:",
      savedOk: "Decision recorded.",
    },
  },

  ar: {
    appDescription: "بوابة مراجعة ملفات الحوادث",
    languageLabel: "اللغة",
    themeToLight: "التبديل إلى الوضع الفاتح",
    themeToDark: "التبديل إلى الوضع الداكن",
    signOut: "تسجيل الخروج",
    roleReviewer: "مكلف بالملفات",
    roleViewer: "للقراءة فقط",
    signin: {
      pageTitle: "تسجيل الدخول",
      heading: "بوابة مراجعة ملفات الحوادث",
      subtitle:
        "سجّل الدخول بحساب شركة التأمين الخاصة بك لفحص الملفات، والتحقق من الأدلة وبنود العقد المستشهد بها، وتسجيل قراراتك.",
      trustBadge: "مصادقة موحدة SSO · عزل تام بين شركات التأمين",
      cta: "تسجيل الدخول بحسابك",
      demoTitle: "حسابات تجريبية",
      demoSubtitle: "شركات تأمين وملفات افتراضية تُعاد تهيئتها عند كل إعادة تشغيل.",
    },
    queues: {
      fraud_review: {
        label: "مراجعة الاحتيال",
        short: "احتيال",
        empty: "لا توجد ملفات مشبوهة للمراجعة حالياً. ستظهر التنبيهات الجديدة هنا.",
      },
      human_review: {
        label: "المراجعة البشرية",
        short: "مراجعة",
        empty: "لا توجد ملفات بانتظار المراجعة. ستظهر الملفات الناقصة أو الغامضة هنا.",
      },
      automatic: {
        label: "قرارات تلقائية",
        short: "تلقائي",
        empty: "لا توجد ملفات تم البت فيها تلقائياً حتى الآن.",
      },
      reviewed: {
        label: "تمت معالجتها",
        short: "معالَجة",
        empty: "لا توجد ملفات معالَجة بعد. ستظهر القرارات التي تسجلها هنا.",
      },
    },
    queueNavAria: "قوائم الملفات",
    dossierCount: (n) => (n === 1 ? "ملف واحد" : n === 2 ? "ملفان" : `${n} ملفات`),
    table: {
      claim: "الملف",
      proposal: "المقترح",
      fraudScore: "مؤشر الاحتيال",
      suggestedAmount: "المبلغ المقترح",
      received: "تاريخ الاستلام",
      openAria: "فتح",
    },
    pager: {
      aria: "ترقيم الصفحات",
      previous: "السابق",
      next: "التالي",
      pageOf: (page, total) => `صفحة ${page} من ${total}`,
    },
    routeLabel: {
      fraud_review: "مراجعة احتيال",
      human_review: "مراجعة بشرية",
      automatic: "تلقائي",
    },
    decisionLabel: {
      covered: "مغطّى",
      not_covered: "غير مغطّى",
      undetermined: "بانتظار القرار",
    },
    fraudThresholdTitle: (pct) => `عتبة مراجعة الاحتيال: ${pct}%`,
    claim: {
      fallbackTitle: "ملف حادث",
      backToQueue: "العودة إلى القائمة",
      policyPrefix: "البوليصة",
      incidentOf: (date) => `، حادث بتاريخ ${date}`,
      receivedOn: (dt) => `، استُلم في ${dt}`,
      failedAnalysis: (err) =>
        `فشل التحليل: ${err}. أعد تشغيله عبر واجهة البرمجة أو تواصل مع الدعم.`,
      unknownError: "خطأ غير معروف",
      pendingAnalysis: "التحليل جارٍ حالياً. حدّث الصفحة بعد بضع ثوانٍ.",
      proposalTitle: "مقترح Arbitra",
      decisionMetric: "القرار",
      amountMetric: "التعويض المقترح",
      fraudMetric: "مؤشر الاحتيال",
      basisTitle: "الأدلة والبنود المعتمدة",
      basisAria: "الأدلة وبنود العقد المستشهد بها",
      signalsTitle: "المؤشرات المرصودة",
      evidencesTitle: "أدلة الملف",
      citedBadge: "مستشهد به",
      reliability: (pct) => `الموثوقية ${pct}%`,
      openFile: (name) => `فتح ${name}`,
      photoAlt: (name) => `صورة ${name}`,
      traceTitle: "مسار التحليل",
      traceFailed: "فشل",
      tracePartial: "جزئي",
      letterTitle: "مسودة الرسالة للمؤمَّن له",
    },
    sourceGroups: {
      form: "التصريح",
      image: "الصور",
      pdf: "فاتورة الإصلاح",
      audio: "التسجيل الصوتي",
      contract: "العقد",
    },
    fixedEvidenceLabels: {
      "ev-form-incident-date": "تاريخ الحادث المصرّح به",
      "ev-form-incident-type": "نوع الحادث",
      "ev-form-estimated-amount": "المبلغ المصرّح به",
      "ev-form-missing-attachments": "وثائق ناقصة",
      "ev-policy-coverage": "ضمانات البوليصة",
      "ev-policy-not-found": "البوليصة غير موجودة",
    },
    pdfEvidenceLabels: {
      "ev-pdf-estimate-amount": "مبلغ فاتورة الإصلاح",
      "ev-pdf-estimate-date": "تاريخ الفاتورة",
      "ev-pdf-repair-zone": "المنطقة المصلَحة في الفاتورة",
      "ev-pdf-error": "فاتورة غير قابلة للقراءة",
    },
    imageErrorLabel: "صورة غير صالحة",
    imageDamageLabel: "صورة الضرر",
    audioLabel: "تسجيل التصريح الصوتي",
    clauseFallback: "البند",
    steps: {
      intake: "استلام الملف",
      form_agent: "قراءة التصريح",
      policy_loader: "تحميل البوليصة",
      image_agent: "تحليل الصور",
      document_agent: "قراءة الفاتورة",
      audio_agent: "تحليل الصوت",
      contract_rag: "البحث في بنود العقد",
      consistency: "فحص الاتساق",
      fraud: "حساب مؤشر الاحتيال",
      arbiter: "إصدار القرار",
    },
    zones: {
      front_bumper: "المصد الأمامي",
      front_left: "الأمام الأيسر",
      front_right: "الأمام الأيمن",
      rear: "الخلف",
      windshield: "الزجاج الأمامي",
      engine: "المحرك",
      multi_zone: "عدة مناطق",
      unknown: "منطقة غير محددة",
    },
    review: {
      title: "قرارك النهائي",
      decisionCount: (n) => (n === 1 ? "قرار واحد" : `${n} قرارات`),
      historyAria: "سجل القرارات",
      readOnly: "حسابك يتيح الاطلاع على الملفات فقط ولا يسمح بتسجيل القرارات.",
      outcomeLabel: "نتيجة الملف",
      decisionAria: "القرار",
      covered: "مغطّى",
      notCovered: "غير مغطّى",
      amountLabel: "مبلغ التعويض",
      amountHelp: "المبلغ المقترح بعد خصم التحمّل (الفرنشيز).",
      resetAmountChip: (formatted) => `استعادة ${formatted}`,
      reasonLabel: "سبب القرار",
      reasonHelp: "يُحفظ ضمن سجل التدقيق الخاص بالملف.",
      submit: "تسجيل القرار",
      submitting: "جارٍ الحفظ…",
      errChooseDecision: "اختر مغطّى أو غير مغطّى.",
      errAmountRequired: "أدخل مبلغ التعويض.",
      errReasonShort: "اشرح قرارك بجملة واحدة على الأقل.",
      errGeneric: "تعذر تسجيل القرار.",
      errNotSavedPrefix: "لم يتم تسجيل القرار:",
      savedOk: "تم تسجيل القرار بنجاح.",
    },
  },

  ary: {
    appDescription: "بوابة مراجعة ملفات الكسيدة",
    languageLabel: "اللغة",
    themeToLight: "بدّل للوضع الفاتح",
    themeToDark: "بدّل للوضع المظلم",
    signOut: "خرج",
    roleReviewer: "مسيّر الملفات",
    roleViewer: "غير للقراءة",
    signin: {
      pageTitle: "الدخول",
      heading: "بوابة مراجعة ملفات الحوادث",
      subtitle:
        "دخل بالكونط ديال شركة التأمين ديالك باش تقلّب الدوسيات، تتأكد من الحجج وبنود الكونطرا، وتسجّل القرار ديالك.",
      trustBadge: "دخول مؤمّن SSO · كل شركة كتشوف غير دوسياتها",
      cta: "دخل بالكونط ديالك",
      demoTitle: "كونطات ديال التجربة",
      demoSubtitle: "شركات ودوسيات غير للتجربة، كيرجعو للزيرو فكل إعادة تشغيل.",
    },
    queues: {
      fraud_review: {
        label: "شبهة غش للتحقق",
        short: "غش",
        empty: "ما كاين تا دوسي مشكوك فيه دابا. أي إشارة جديدة غتبان هنا.",
      },
      human_review: {
        label: "مراجعة بشرية",
        short: "مراجعة",
        empty: "ما كاين تا دوسي كيتسنى المراجعة. الدوسيات اللي ناقصين ولا ما واضحينش كيبانو هنا.",
      },
      automatic: {
        label: "تقرّرو أوتوماتيك",
        short: "أوتو",
        empty: "مازال ما كاين تا دوسي تقرّر أوتوماتيك.",
      },
      reviewed: {
        label: "تسدّو",
        short: "مسدودين",
        empty: "مازال ما سدّيتي تا دوسي. القرارات اللي كتسجّل غيبانو هنا.",
      },
    },
    queueNavAria: "لوائح الدوسيات",
    dossierCount: (n) => (n === 1 ? "دوسي واحد" : `${n} دوسيات`),
    table: {
      claim: "الدوسي",
      proposal: "الاقتراح",
      fraudScore: "نسبة الشك",
      suggestedAmount: "المبلغ المقترح",
      received: "وصل نهار",
      openAria: "حلّ",
    },
    pager: {
      aria: "الصفحات",
      previous: "اللي قبل",
      next: "اللي جاي",
      pageOf: (page, total) => `صفحة ${page} من ${total}`,
    },
    routeLabel: {
      fraud_review: "تحقق غش",
      human_review: "مراجعة بشرية",
      automatic: "أوتوماتيك",
    },
    decisionLabel: {
      covered: "مغطّي",
      not_covered: "ما مغطّيش",
      undetermined: "خاصو قرار",
    },
    fraudThresholdTitle: (pct) => `الحد ديال التحقق من الغش: ${pct}%`,
    claim: {
      fallbackTitle: "دوسي",
      backToQueue: "رجع للائحة",
      policyPrefix: "البوليصة",
      incidentOf: (date) => `، كسيدة نهار ${date}`,
      receivedOn: (dt) => `، وصل نهار ${dt}`,
      failedAnalysis: (err) =>
        `وقع مشكل فالتحليل: ${err}. عاود خدمو من API ولا تواصل مع الدعم.`,
      unknownError: "خطأ ما معروفش",
      pendingAnalysis: "التحليل باقي خدام. عاود شارجي الصفحة بعد ثواني.",
      proposalTitle: "اقتراح Arbitra",
      decisionMetric: "القرار",
      amountMetric: "التعويض المقترح",
      fraudMetric: "نسبة الشك",
      basisTitle: "علاش تبنى هاد الاقتراح",
      basisAria: "الحجج وبنود الكونطرا المذكورين",
      signalsTitle: "الإشارات اللي تلاقاو",
      evidencesTitle: "حجج ووثائق الدوسي",
      citedBadge: "مذكور",
      reliability: (pct) => `درجة الثقة ${pct}%`,
      openFile: (name) => `حلّ ${name}`,
      photoAlt: (name) => `تصويرة ${name}`,
      traceTitle: "مراحل التحليل",
      traceFailed: "فشل",
      tracePartial: "ناقص",
      letterTitle: "مسودة البريّة للمؤمّن",
    },
    sourceGroups: {
      form: "التصريح",
      image: "التصاور",
      pdf: "الدوفي",
      audio: "الأوديو",
      contract: "الكونطرا",
    },
    fixedEvidenceLabels: {
      "ev-form-incident-date": "تاريخ الكسيدة المصرّح بيه",
      "ev-form-incident-type": "نوع الكسيدة",
      "ev-form-estimated-amount": "المبلغ المصرّح بيه",
      "ev-form-missing-attachments": "وراق ناقصين",
      "ev-policy-coverage": "ضمانات البوليصة",
      "ev-policy-not-found": "البوليصة ما كايناش",
    },
    pdfEvidenceLabels: {
      "ev-pdf-estimate-amount": "مبلغ الدوفي",
      "ev-pdf-estimate-date": "تاريخ الدوفي",
      "ev-pdf-repair-zone": "البلاصة اللي تصلحات فالدوفي",
      "ev-pdf-error": "دوفي ما كيتقراش",
    },
    imageErrorLabel: "تصويرة ما صالحاش",
    imageDamageLabel: "تصويرة ديال الضرر",
    audioLabel: "تسجيل التصريح",
    clauseFallback: "البند",
    steps: {
      intake: "استقبال الدوسي",
      form_agent: "قراءة التصريح",
      policy_loader: "جبدان البوليصة",
      image_agent: "تحليل التصاور",
      document_agent: "قراءة الدوفي",
      audio_agent: "تحليل الأوديو",
      contract_rag: "التقلاب فالكونطرا",
      consistency: "مقارنة المعطيات",
      fraud: "حساب نسبة الشك",
      arbiter: "القرار",
    },
    zones: {
      front_bumper: "البارشوك القدامي",
      front_left: "القدام ليسر",
      front_right: "القدام ليمن",
      rear: "اللور",
      windshield: "الزاج القدامي",
      engine: "الموطور",
      multi_zone: "بزاف د البلايص",
      unknown: "بلاصة ما معروفاش",
    },
    review: {
      title: "القرار ديالك",
      decisionCount: (n) => (n === 1 ? "قرار واحد" : `${n} قرارات`),
      historyAria: "تاريخ القرارات",
      readOnly: "الكونط ديالك غير باش تشوف الدوسيات، ما تقدرش تسجّل قرار.",
      outcomeLabel: "النتيجة ديال الدوسي",
      decisionAria: "القرار",
      covered: "مغطّي",
      notCovered: "ما مغطّيش",
      amountLabel: "المبلغ اللي يتعوّض",
      amountHelp: "المبلغ المقترح من بعد ما نقصنا الفرنشيز.",
      resetAmountChip: (formatted) => `رجّع ${formatted}`,
      reasonLabel: "السبب ديال القرار",
      reasonHelp: "كيتسجّل فالتاريخ ديال الدوسي.",
      submit: "سجّل القرار",
      submitting: "كيتسجّل…",
      errChooseDecision: "ختار واش مغطّي ولا ما مغطّيش.",
      errAmountRequired: "دخل المبلغ اللي غيتعوّض.",
      errReasonShort: "شرح القرار ديالك بجملة وحدة على الأقل.",
      errGeneric: "ما قدرناش نسجّلو القرار.",
      errNotSavedPrefix: "القرار ما تسجّلش:",
      savedOk: "القرار تسجّل مزيان.",
    },
  },
};

export function getMessages(locale: Locale): Messages {
  return DICTIONARY[locale] ?? DICTIONARY[DEFAULT_LOCALE];
}
