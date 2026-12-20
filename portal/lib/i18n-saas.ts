import { DEFAULT_LOCALE, type Locale } from "./i18n";

export interface SaasMessages {
  nav: {
    newClaim: string;
    newClaimShort: string;
    dashboard: string;
    dashboardShort: string;
    admin: string;
    adminShort: string;
  };
  photo: {
    inspect: string;
    overlayOn: string;
    overlayOff: string;
    close: string;
    openOriginal: string;
    duplicateOf: string;
    zoneLabel: string;
    severityLabel: string;
    modelLabel: string;
    qualityLabel: string;
  };
  submit: {
    pageTitle: string;
    heading: string;
    subtitle: string;
    readOnly: string;
    refLabel: string;
    refHelp: string;
    policyLabel: string;
    policyHelp: string;
    dateLabel: string;
    typeLabel: string;
    types: Record<string, string>;
    amountLabel: string;
    amountHelp: string;
    descLabel: string;
    descHelp: string;
    filesLabel: string;
    filesHint: string;
    filesSelected: (n: number) => string;
    removeFile: string;
    submitBtn: string;
    submittingBtn: string;
    analyzingTitle: string;
    analyzingSubtitle: string;
    steps: string[];
    errRequired: string;
    errFailed: string;
    samplePreset: string;
  };
  dashboard: {
    pageTitle: string;
    heading: string;
    subtitle: string;
    kpiTotal: string;
    kpiAutomation: string;
    kpiFraudRate: string;
    kpiAgreement: string;
    kpiLatency: string;
    kpiEligible: string;
    kpiApproved: string;
    routesTitle: string;
    decisionsTitle: string;
    latenciesTitle: string;
    modelTitle: string;
    modelSubtitle: string;
    perClassTitle: string;
    regulatoryTitle: string;
    regulatorySubtitle: string;
    noData: string;
  };
  admin: {
    pageTitle: string;
    heading: string;
    subtitle: string;
    roleAdmin: string;
    noAdminAccess: string;
    tabs: {
      keys: string;
      webhooks: string;
      pack: string;
      audit: string;
    };
    keys: {
      title: string;
      subtitle: string;
      nameLabel: string;
      scopesLabel: string;
      createBtn: string;
      creatingBtn: string;
      createdNotice: string;
      copyBtn: string;
      copiedBtn: string;
      revokeBtn: string;
      confirmRevoke: string;
      errNameRequired: string;
      errCreateFailed: string;
      revokedBadge: string;
      activeBadge: string;
      empty: string;
      neverUsed: string;
      colName: string;
      colPrefix: string;
      colScopes: string;
      colStatus: string;
      colCreated: string;
    };
    webhooks: {
      title: string;
      subtitle: string;
      urlLabel: string;
      urlHelp: string;
      eventsLabel: string;
      createBtn: string;
      creatingBtn: string;
      secretNotice: string;
      deleteBtn: string;
      confirmDelete: string;
      errUrlEventsRequired: string;
      errCreateFailed: string;
      empty: string;
      lastStatus: string;
    };
    pack: {
      title: string;
      thresholdsTitle: string;
      clausesTitle: string;
      exclusionsTitle: string;
      regulatoryTitle: string;
    };
    audit: {
      title: string;
      subtitle: string;
      exportCsv: string;
      empty: string;
      colTime: string;
      colActor: string;
      colAction: string;
      colDetail: string;
    };
  };
  demoQuickCopy: string;
  demoCopied: string;
}

const SAAS_DICT: Record<Locale, SaasMessages> = {
  fr: {
    nav: {
      newClaim: "Nouveau sinistre",
      newClaimShort: "Déclarer",
      dashboard: "Analytique & Modèle",
      dashboardShort: "Stats",
      admin: "Administration",
      adminShort: "Admin",
    },
    photo: {
      inspect: "Inspecter",
      overlayOn: "Masques YOLO actifs",
      overlayOff: "Afficher YOLO",
      close: "Fermer",
      openOriginal: "Ouvrir l'original",
      duplicateOf: "Photo réutilisée du dossier",
      zoneLabel: "Zone",
      severityLabel: "Sévérité",
      modelLabel: "Moteur vision",
      qualityLabel: "Netteté Laplacien",
    },
    submit: {
      pageTitle: "Nouveau sinistre",
      heading: "Soumettre un sinistre pour analyse live",
      subtitle:
        "Déposez la déclaration, les photos de dommages et le devis PDF : Arbitra exécute en parallèle la vision, l'OCR, le RAG contractuel et le score de fraude.",
      readOnly: "Votre rôle ne permet pas de soumettre de nouveaux sinistres.",
      refLabel: "Référence dossier",
      refHelp: "Identifiant unique (ex. CLM-2026-901).",
      policyLabel: "Police d'assurance",
      policyHelp: "Sélectionnez une police active de votre compagnie.",
      dateLabel: "Date du sinistre",
      typeLabel: "Nature du sinistre",
      types: {
        Collision: "Collision",
        "Bris de glace": "Bris de glace",
        Vol: "Vol",
        Incendie: "Incendie",
        "Catastrophe naturelle": "Catastrophe naturelle",
        "Panne mécanique": "Panne mécanique",
      },
      amountLabel: "Montant estimé",
      amountHelp: "Montant déclaré par l'assuré (optionnel).",
      descLabel: "Description des circonstances",
      descHelp: "Indiquez la zone touchée (ex. choc pare-chocs avant gauche en stationnement).",
      filesLabel: "Pièces justificatives (Photos JPG/PNG/WEBP, Devis PDF, Audio)",
      filesHint: "Glissez-déposez vos fichiers ici ou cliquez pour parcourir (max 10 fichiers, 15 Mo chacun).",
      filesSelected: (n) => `${n} fichier${n > 1 ? "s" : ""} prêt${n > 1 ? "s" : ""}`,
      removeFile: "Retirer",
      submitBtn: "Lancer l'analyse Arbitra",
      submittingBtn: "Envoi en cours…",
      analyzingTitle: "Analyse multi-agents en cours…",
      analyzingSubtitle: "Exécution parallèle des agents vision, document/OCR, RAG contrat, cohérence et fraude.",
      steps: ["Réception & validation", "Vision & OCR devis", "RAG contrat & fraude", "Arbitrage & lettre"],
      errRequired: "Veuillez renseigner la référence, la police et la date du sinistre.",
      errFailed: "Impossible de soumettre le dossier :",
      samplePreset: "Pré-remplir un exemple collision",
    },
    dashboard: {
      pageTitle: "Analytique",
      heading: "Analytique & Évaluation",
      subtitle: "Performance opérationnelle de votre compagnie, latence du pipeline et métriques du modèle VehiDE.",
      kpiTotal: "Dossiers traités",
      kpiAutomation: "Taux d'automatisation",
      kpiFraudRate: "Taux alerte fraude",
      kpiAgreement: "Accord humain / IA",
      kpiLatency: "Latence moyenne",
      kpiEligible: "Montant éligible proposé",
      kpiApproved: "Indemnisé (validé)",
      routesTitle: "Répartition des orientations",
      decisionsTitle: "Issues proposées par Arbitra",
      latenciesTitle: "Latence moyenne par étape (ms)",
      modelTitle: "Modèle Vision · YOLO26n-seg (VehiDE)",
      modelSubtitle: "Entraîné sur 11 621 images (Apache 2.0), évalué sur 2 324 images de validation.",
      perClassTitle: "Précision AP50 par classe de dommage",
      regulatoryTitle: "Couche réglementaire active",
      regulatorySubtitle: "Référentiel légal intégré au Policy Pack de votre assureur.",
      noData: "Aucune donnée disponible pour le moment.",
    },
    admin: {
      pageTitle: "Administration",
      heading: "Console d'administration SaaS",
      subtitle: "Gérez les clés API de votre compagnie, les webhooks signés HMAC, le Policy Pack et le journal d'audit.",
      roleAdmin: "Administrateur",
      noAdminAccess: "L'accès aux clés API et webhooks nécessite le rôle Administrateur (arbitra-admin). Vous pouvez consulter le Policy Pack et le journal d'audit ci-dessous.",
      tabs: {
        keys: "Clés API",
        webhooks: "Webhooks",
        pack: "Policy Pack & Loi",
        audit: "Journal d'audit",
      },
      keys: {
        title: "Clés API de la compagnie",
        subtitle: "Seul le hash SHA-256 est conservé en base. La clé en clair n'est affichée qu'une seule fois à la création.",
        nameLabel: "Nom de l'intégration",
        scopesLabel: "Permissions (scopes)",
        createBtn: "Créer une clé API",
        creatingBtn: "Création…",
        createdNotice: "Copiez cette clé maintenant : elle ne sera plus jamais affichée.",
        copyBtn: "Copier",
        copiedBtn: "Copié",
        revokeBtn: "Révoquer",
        confirmRevoke: "Révoquer définitivement cette clé API ? Les intégrations qui l'utilisent cesseront immédiatement de fonctionner.",
        errNameRequired: "Veuillez indiquer un nom pour cette clé API.",
        errCreateFailed: "Impossible de créer la clé API.",
        revokedBadge: "Révoquée",
        activeBadge: "Active",
        empty: "Aucune clé API créée pour cette compagnie.",
        neverUsed: "Jamais utilisée",
        colName: "Nom",
        colPrefix: "Préfixe",
        colScopes: "Scopes",
        colStatus: "État",
        colCreated: "Créée le",
      },
      webhooks: {
        title: "Webhooks sortants (HMAC-SHA256)",
        subtitle: "Recevez automatiquement chaque décision ou revue dans votre système cœur d'assurance.",
        urlLabel: "URL de destination (https://...)",
        urlHelp: "Chaque requête porte l'en-tête X-Arbitra-Signature (sha256).",
        eventsLabel: "Événements abonnés",
        createBtn: "Ajouter un webhook",
        creatingBtn: "Ajout…",
        secretNotice: "Secret de signature HMAC (affiché une seule fois) :",
        deleteBtn: "Supprimer",
        confirmDelete: "Supprimer ce webhook ? Votre système ne recevra plus ces notifications.",
        errUrlEventsRequired: "Renseignez une URL HTTPS valide et au moins un événement.",
        errCreateFailed: "Impossible de créer le webhook.",
        empty: "Aucun webhook configuré.",
        lastStatus: "Dernier statut HTTP",
      },
      pack: {
        title: "Configuration du Policy Pack",
        thresholdsTitle: "Seuils de décision",
        clausesTitle: "Mapping d'intentions vers clauses",
        exclusionsTitle: "Périls exclus",
        regulatoryTitle: "Cadre réglementaire (Maroc)",
      },
      audit: {
        title: "Journal d'audit immuable",
        subtitle: "Traçabilité complète des soumissions, décisions moteur, revues humaines et effacements CNDP.",
        exportCsv: "Exporter CSV",
        empty: "Aucun événement d'audit.",
        colTime: "Date",
        colActor: "Acteur",
        colAction: "Action",
        colDetail: "Détails",
      },
    },
    demoQuickCopy: "Copier",
    demoCopied: "Copié !",
  },

  en: {
    nav: {
      newClaim: "New claim",
      newClaimShort: "Submit",
      dashboard: "Analytics & Model",
      dashboardShort: "Stats",
      admin: "Administration",
      adminShort: "Admin",
    },
    photo: {
      inspect: "Inspect",
      overlayOn: "YOLO masks on",
      overlayOff: "Show YOLO",
      close: "Close",
      openOriginal: "Open original",
      duplicateOf: "Reused photo from claim",
      zoneLabel: "Zone",
      severityLabel: "Severity",
      modelLabel: "Vision engine",
      qualityLabel: "Laplacian sharpness",
    },
    submit: {
      pageTitle: "New claim",
      heading: "Submit a claim for live analysis",
      subtitle:
        "Upload the declaration, damage photos, and repair estimate PDF: Arbitra runs vision, OCR, contract RAG, and fraud scoring in parallel.",
      readOnly: "Your role does not allow submitting new claims.",
      refLabel: "Claim reference",
      refHelp: "Unique claim ID (e.g. CLM-2026-901).",
      policyLabel: "Insurance policy",
      policyHelp: "Choose an active policy for your insurer.",
      dateLabel: "Incident date",
      typeLabel: "Incident type",
      types: {
        Collision: "Collision",
        "Bris de glace": "Windshield / Glass",
        Vol: "Theft",
        Incendie: "Fire",
        "Catastrophe naturelle": "Natural disaster",
        "Panne mécanique": "Mechanical breakdown",
      },
      amountLabel: "Estimated amount",
      amountHelp: "Declared damage estimate (optional).",
      descLabel: "Incident description",
      descHelp: "Describe the damaged area (e.g. front bumper collision while parked).",
      filesLabel: "Attachments (JPG/PNG/WEBP photos, PDF estimate, audio)",
      filesHint: "Drop files here or click to browse (up to 10 files, 15 MB each).",
      filesSelected: (n) => `${n} file${n !== 1 ? "s" : ""} ready`,
      removeFile: "Remove",
      submitBtn: "Run Arbitra analysis",
      submittingBtn: "Uploading…",
      analyzingTitle: "Multi-agent pipeline running…",
      analyzingSubtitle: "Executing vision, OCR estimate parsing, contract RAG, consistency, and fraud checks in parallel.",
      steps: ["Intake & validation", "Vision & estimate OCR", "Contract RAG & fraud", "Arbiter & letter"],
      errRequired: "Please provide claim reference, policy, and incident date.",
      errFailed: "Could not submit claim:",
      samplePreset: "Fill collision sample",
    },
    dashboard: {
      pageTitle: "Analytics",
      heading: "Analytics & Evaluation",
      subtitle: "Operational KPIs for your insurer, pipeline latency breakdown, and VehiDE vision model benchmarks.",
      kpiTotal: "Total claims",
      kpiAutomation: "Automation rate",
      kpiFraudRate: "Fraud flag rate",
      kpiAgreement: "Human / AI agreement",
      kpiLatency: "Avg pipeline latency",
      kpiEligible: "Suggested payout",
      kpiApproved: "Approved payout",
      routesTitle: "Routing breakdown",
      decisionsTitle: "Proposed decisions",
      latenciesTitle: "Average latency per step (ms)",
      modelTitle: "Vision Model · YOLO26n-seg (VehiDE)",
      modelSubtitle: "Trained on 11,621 images (Apache 2.0), evaluated on 2,324 validation images.",
      perClassTitle: "Per-class box AP50",
      regulatoryTitle: "Active regulatory layer",
      regulatorySubtitle: "Legal compliance rules linked to your insurer's Policy Pack.",
      noData: "No data available yet.",
    },
    admin: {
      pageTitle: "Administration",
      heading: "SaaS Administration Console",
      subtitle: "Manage insurer API keys, HMAC-signed webhooks, Policy Pack configuration, and immutable audit logs.",
      roleAdmin: "Administrator",
      noAdminAccess: "Managing API keys and webhooks requires the Administrator role (arbitra-admin). You can still inspect the Policy Pack and Audit Trail below.",
      tabs: {
        keys: "API Keys",
        webhooks: "Webhooks",
        pack: "Policy Pack & Law",
        audit: "Audit Log",
      },
      keys: {
        title: "Insurer API keys",
        subtitle: "Only SHA-256 hashes are stored. Plaintext tokens are shown exactly once at creation.",
        nameLabel: "Integration name",
        scopesLabel: "Permissions (scopes)",
        createBtn: "Create API key",
        creatingBtn: "Creating…",
        createdNotice: "Copy this token now — it will never be shown again.",
        copyBtn: "Copy",
        copiedBtn: "Copied",
        revokeBtn: "Revoke",
        confirmRevoke: "Permanently revoke this API key? Integrations using it will stop working immediately.",
        errNameRequired: "Please provide a name for this API key.",
        errCreateFailed: "Could not create API key.",
        revokedBadge: "Revoked",
        activeBadge: "Active",
        empty: "No API keys created for this insurer.",
        neverUsed: "Never used",
        colName: "Name",
        colPrefix: "Prefix",
        colScopes: "Scopes",
        colStatus: "Status",
        colCreated: "Created",
      },
      webhooks: {
        title: "Outbound webhooks (HMAC-SHA256)",
        subtitle: "Receive claim decisions and human reviews automatically in your core insurance system.",
        urlLabel: "Endpoint URL (https://...)",
        urlHelp: "Signed via X-Arbitra-Signature (sha256).",
        eventsLabel: "Subscribed events",
        createBtn: "Add webhook",
        creatingBtn: "Adding…",
        secretNotice: "HMAC signing secret (shown once):",
        deleteBtn: "Delete",
        confirmDelete: "Delete this webhook? Your endpoint will stop receiving notifications.",
        errUrlEventsRequired: "Provide a valid HTTPS URL and select at least one event.",
        errCreateFailed: "Could not create webhook.",
        empty: "No webhooks configured.",
        lastStatus: "Last HTTP status",
      },
      pack: {
        title: "Policy Pack configuration",
        thresholdsTitle: "Decision thresholds",
        clausesTitle: "Intent-to-clause mapping",
        exclusionsTitle: "Excluded perils",
        regulatoryTitle: "Regulatory framework",
      },
      audit: {
        title: "Immutable audit trail",
        subtitle: "Complete traceability of submissions, engine decisions, human reviews, and data-subject erasures.",
        exportCsv: "Export CSV",
        empty: "No audit events yet.",
        colTime: "Timestamp",
        colActor: "Actor",
        colAction: "Action",
        colDetail: "Details",
      },
    },
    demoQuickCopy: "Copy",
    demoCopied: "Copied!",
  },

  ar: {
    nav: {
      newClaim: "تصريح جديد",
      newClaimShort: "تصريح",
      dashboard: "التحليلات والنموذج",
      dashboardShort: "إحصائيات",
      admin: "الإدارة",
      adminShort: "إدارة",
    },
    photo: {
      inspect: "فحص",
      overlayOn: "إخفاء طبقة YOLO",
      overlayOff: "إظهار YOLO",
      close: "إغلاق",
      openOriginal: "فتح الأصل",
      duplicateOf: "صورة مكررة من الملف",
      zoneLabel: "المنطقة",
      severityLabel: "شدة الضرر",
      modelLabel: "محرك الرؤية",
      qualityLabel: "وضوح الصورة",
    },
    submit: {
      pageTitle: "تصريح بحادث جديد",
      heading: "إرسال ملف حادث للتحليل الفوري",
      subtitle:
        "ارفع التصريح وصور الأضرار وفاتورة الإصلاح (PDF): يشغّل Arbitra بالتوازي تحليل الصور، قراءة الفاتورة، البحث في بنود العقد، وتقييم الاحتيال.",
      readOnly: "صلاحية حسابك لا تسمح بإرسال ملفات حوادث جديدة.",
      refLabel: "مرجع الملف",
      refHelp: "معرّف فريد للملف (مثال: CLM-2026-901).",
      policyLabel: "بوليصة التأمين",
      policyHelp: "اختر بوليصة سارية تابعة لشركتك.",
      dateLabel: "تاريخ الحادث",
      typeLabel: "نوع الحادث",
      types: {
        Collision: "اصطدام",
        "Bris de glace": "كسر الزجاج",
        Vol: "سرقة",
        Incendie: "حريق",
        "Catastrophe naturelle": "كارثة طبيعية",
        "Panne mécanique": "عطل ميكانيكي",
      },
      amountLabel: "المبلغ التقديري",
      amountHelp: "المبلغ المصرّح به من طرف المؤمَّن له (اختياري).",
      descLabel: "وصف ظروف الحادث",
      descHelp: "حدّد المنطقة المتضررة (مثال: اصطدام بالمصد الأمامي أثناء التوقف).",
      filesLabel: "الوثائق المرفقة (صور JPG/PNG/WEBP، فاتورة PDF، تسجيل صوتي)",
      filesHint: "اسحب الملفات هنا أو انقر للاختيار (بحد أقصى 10 ملفات، 15 ميغابايت لكل ملف).",
      filesSelected: (n) => (n === 1 ? "ملف واحد جاهز" : `${n} ملفات جاهزة`),
      removeFile: "إزالة",
      submitBtn: "بدء تحليل Arbitra",
      submittingBtn: "جارٍ الإرسال…",
      analyzingTitle: "التحليل متعدد الوكلاء جارٍ…",
      analyzingSubtitle: "تشغيل متوازٍ لوكلاء الرؤية، قراءة الفاتورة، بنود العقد، الاتساق، ومؤشر الاحتيال.",
      steps: ["الاستلام والتحقق", "الرؤية وقراءة الفاتورة", "العقد ومؤشر الاحتيال", "القرار ومسودة الرسالة"],
      errRequired: "يرجى إدخال مرجع الملف والبوليصة وتاريخ الحادث.",
      errFailed: "تعذر إرسال الملف:",
      samplePreset: "تعبئة مثال اصطدام",
    },
    dashboard: {
      pageTitle: "التحليلات",
      heading: "التحليلات وتقييم النموذج",
      subtitle: "مؤشرات الأداء التشغيلية لشركتك، زمن معالجة كل مرحلة، ودقة نموذج الرؤية VehiDE.",
      kpiTotal: "إجمالي الملفات",
      kpiAutomation: "نسبة الأتمتة",
      kpiFraudRate: "نسبة تنبيهات الاحتيال",
      kpiAgreement: "توافق الإنسان / الذكاء",
      kpiLatency: "متوسط زمن المعالجة",
      kpiEligible: "التعويض المقترح",
      kpiApproved: "التعويض المعتمد",
      routesTitle: "توزيع المسارات",
      decisionsTitle: "القرارات المقترحة",
      latenciesTitle: "متوسط زمن كل مرحلة (مللي ثانية)",
      modelTitle: "نموذج الرؤية · YOLO26n-seg (VehiDE)",
      modelSubtitle: "مدرَّب على 11,621 صورة (Apache 2.0) ومقيَّم على 2,324 صورة اختبار.",
      perClassTitle: "دقة AP50 لكل فئة ضرر",
      regulatoryTitle: "الطبقة التنظيمية المفعّلة",
      regulatorySubtitle: "القواعد القانونية المدمجة في حزمة شركة التأمين.",
      noData: "لا توجد بيانات بعد.",
    },
    admin: {
      pageTitle: "الإدارة",
      heading: "لوحة إدارة المنصة SaaS",
      subtitle: "إدارة مفاتيح API، إشعارات Webhooks الموقّعة بـ HMAC، إعدادات العقد، وسجل التدقيق.",
      roleAdmin: "مدير النظام",
      noAdminAccess: "تتطلب إدارة مفاتيح API وWebhooks صلاحية المدير (arbitra-admin). يمكنك الاطلاع على حزمة العقد وسجل التدقيق أدناه.",
      tabs: {
        keys: "مفاتيح API",
        webhooks: "Webhooks",
        pack: "حزمة العقد والقانون",
        audit: "سجل التدقيق",
      },
      keys: {
        title: "مفاتيح API الخاصة بالشركة",
        subtitle: "يُحفظ فقط توقيع SHA-256 في قاعدة البيانات. يُعرض المفتاح مرة واحدة فقط عند الإنشاء.",
        nameLabel: "اسم التكامل",
        scopesLabel: "الصلاحيات (Scopes)",
        createBtn: "إنشاء مفتاح API",
        creatingBtn: "جارٍ الإنشاء…",
        createdNotice: "انسخ هذا المفتاح الآن، لن يظهر مرة أخرى.",
        copyBtn: "نسخ",
        copiedBtn: "تم النسخ",
        revokeBtn: "إلغاء",
        confirmRevoke: "هل تريد إلغاء مفتاح API هذا نهائياً؟ ستتوقف التكاملات المرتبطة به فوراً.",
        errNameRequired: "يرجى إدخال اسم لمفتاح API.",
        errCreateFailed: "تعذر إنشاء مفتاح API.",
        revokedBadge: "ملغى",
        activeBadge: "نشط",
        empty: "لا توجد مفاتيح API حالياً.",
        neverUsed: "لم يُستخدم بعد",
        colName: "الاسم",
        colPrefix: "البادئة",
        colScopes: "الصلاحيات",
        colStatus: "الحالة",
        colCreated: "تاريخ الإنشاء",
      },
      webhooks: {
        title: "إشعارات Webhooks الموقّعة (HMAC-SHA256)",
        subtitle: "استقبل القرارات والمراجعات البشرية تلقائياً في نظام التأمين الخاص بك.",
        urlLabel: "رابط الاستقبال (https://...)",
        urlHelp: "موقّع عبر الترويسة X-Arbitra-Signature (sha256).",
        eventsLabel: "الأحداث المشترَك بها",
        createBtn: "إضافة Webhook",
        creatingBtn: "جارٍ الإضافة…",
        secretNotice: "مفتاح التوقيع السري HMAC (يُعرض مرة واحدة):",
        deleteBtn: "حذف",
        confirmDelete: "هل تريد حذف هذا الـ Webhook؟ سيتوقف إرسال الإشعارات إليه.",
        errUrlEventsRequired: "أدخل رابط HTTPS صالحاً واختر حدثاً واحداً على الأقل.",
        errCreateFailed: "تعذر إنشاء الـ Webhook.",
        empty: "لا توجد Webhooks مفعّلة.",
        lastStatus: "آخر حالة HTTP",
      },
      pack: {
        title: "إعدادات حزمة البوليصة (Policy Pack)",
        thresholdsTitle: "عتبات القرار",
        clausesTitle: "ربط المقاصد ببنود العقد",
        exclusionsTitle: "المخاطر المستثناة",
        regulatoryTitle: "الإطار القانوني (المغرب)",
      },
      audit: {
        title: "سجل التدقيق غير القابل للتعديل",
        subtitle: "تتبّع كامل لكل التصريحات، قرارات المحرك، المراجعات البشرية، وطلبات المحو وفق القانون 09-08.",
        exportCsv: "تصدير CSV",
        empty: "لا توجد أحداث مسجلة.",
        colTime: "التاريخ",
        colActor: "الفاعل",
        colAction: "الإجراء",
        colDetail: "التفاصيل",
      },
    },
    demoQuickCopy: "نسخ",
    demoCopied: "تم النسخ!",
  },

  ary: {
    nav: {
      newClaim: "دوسي جديد",
      newClaimShort: "دوسي +",
      dashboard: "الإحصائيات والموديل",
      dashboardShort: "إحصائيات",
      admin: "الإدارة",
      adminShort: "إدارة",
    },
    photo: {
      inspect: "قلّب",
      overlayOn: "خبّي YOLO",
      overlayOff: "بيّن YOLO",
      close: "سدّ",
      openOriginal: "حلّ الأصل",
      duplicateOf: "تصويرة معاودة من الدوسي",
      zoneLabel: "البلاصة",
      severityLabel: "درجة الضرر",
      modelLabel: "محرك التصاور",
      qualityLabel: "وضوح التصويرة",
    },
    submit: {
      pageTitle: "دوسي جديد",
      heading: "صيفط دوسي ديال كسيدة للتحليل لايف",
      subtitle:
        "حط التصريح، التصاور ديال الضرر والدوفي PDF: Arbitra كيخدم بالتوازي تحليل التصاور، قراءة الدوفي، بنود الكونطرا، ونسبة الشك.",
      readOnly: "الكونط ديالك ما عندوش الحق يصيفط دوسيات جداد.",
      refLabel: "مرجع الدوسي",
      refHelp: "كود خاص بالدوسي (مثال: CLM-2026-901).",
      policyLabel: "البوليصة",
      policyHelp: "ختار بوليصة خدامة ديال الشركة.",
      dateLabel: "تاريخ الكسيدة",
      typeLabel: "نوع الكسيدة",
      types: {
        Collision: "اصطدام / شوك",
        "Bris de glace": "هرس الزاج",
        Vol: "سرقة",
        Incendie: "عافية / حريق",
        "Catastrophe naturelle": "كارثة طبيعية",
        "Panne mécanique": "عطب ميكانيكي",
      },
      amountLabel: "المبلغ التقديري",
      amountHelp: "المبلغ اللي صرّح بيه المؤمّن (اختياري).",
      descLabel: "شرح كيفاش وقعت الكسيدة",
      descHelp: "ذكر البلاصة اللي تضررات (مثال: ضربة فالبارشوك القدامي ف الباركينغ).",
      filesLabel: "الوثائق (تصاور JPG/PNG/WEBP، دوفي PDF، أوديو)",
      filesHint: "جرّ الملفات هنا ولا كليكي باش تختار (ماكس 10 ملفات، 15 ميغا لكل واحد).",
      filesSelected: (n) => (n === 1 ? "ملف واحد واجد" : `${n} ملفات واجدين`),
      removeFile: "حيد",
      submitBtn: "خدم تحليل Arbitra",
      submittingBtn: "كيتصيفط…",
      analyzingTitle: "التحليل خدام دابا…",
      analyzingSubtitle: "الوكلاء خدامين بالتوازي على التصاور، الدوفي، الكونطرا، والغش.",
      steps: ["استقبال والتحقق", "التصاور والدوفي", "الكونطرا ونسبة الشك", "القرار والبريّة"],
      errRequired: "عمّر مرجع الدوسي، البوليصة، وتاريخ الكسيدة.",
      errFailed: "ما قدرناش نصيفطو الدوسي:",
      samplePreset: "عمّر مثال ديال شوك",
    },
    dashboard: {
      pageTitle: "الإحصائيات",
      heading: "الإحصائيات وتقييم الموديل",
      subtitle: "أرقام الأداء ديال الشركة، سرعة التحليل، ودقة موديل التصاور VehiDE.",
      kpiTotal: "مجموع الدوسيات",
      kpiAutomation: "نسبة الأوتوماتيك",
      kpiFraudRate: "نسبة شبهة الغش",
      kpiAgreement: "توافق الإنسان مع AI",
      kpiLatency: "متوسط السرعة",
      kpiEligible: "التعويض المقترح",
      kpiApproved: "التعويض المصادق عليه",
      routesTitle: "توزيع المسارات",
      decisionsTitle: "القرارات المقترحة",
      latenciesTitle: "سرعة كل مرحلة (ms)",
      modelTitle: "موديل التصاور · YOLO26n-seg (VehiDE)",
      modelSubtitle: "مدرّب على 11,621 تصويرة (Apache 2.0) ومجرب على 2,324 تصويرة.",
      perClassTitle: "دقة AP50 لكل نوع ضرر",
      regulatoryTitle: "القوانين المغربية المفعّلة",
      regulatorySubtitle: "القواعد القانونية المربوطة بالكونطرا ديال الشركة.",
      noData: "مازال ما كاينينش معطيات.",
    },
    admin: {
      pageTitle: "الإدارة",
      heading: "لوحة إدارة SaaS",
      subtitle: "سيّر سوارت API، الـ Webhooks الموقّعين بـ HMAC، إعدادات Policy Pack، وسجل التتبع.",
      roleAdmin: "أدمين",
      noAdminAccess: "باش تسيّر سوارت API و Webhooks خاصك كونط أدمين (arbitra-admin). تقدر تشوف Policy Pack وسجل التتبع لتحت.",
      tabs: {
        keys: "سوارت API",
        webhooks: "Webhooks",
        pack: "الكونطرا والقانون",
        audit: "سجل التتبع",
      },
      keys: {
        title: "سوارت API ديال الشركة",
        subtitle: "غير الـ hash SHA-256 اللي كيتخزّن. الساروت الحقيقي كيبان مرة وحدة فقط فاش كيتصاوب.",
        nameLabel: "سمية الربط (Integration)",
        scopesLabel: "الصلاحيات (Scopes)",
        createBtn: "صاوب ساروت API",
        creatingBtn: "كيتصاوب…",
        createdNotice: "كوبي هاد الساروت دابا، ما غيعاودش يبان من بعد.",
        copyBtn: "كوبي",
        copiedBtn: "تْكوپى",
        revokeBtn: "وقّف",
        confirmRevoke: "بصح باغي توقّف هاد ساروت API؟ أي سيستيم خدام بيه غيوقف ديك الساعة.",
        errNameRequired: "دخل سمية لهاد ساروت API.",
        errCreateFailed: "ما قدرناش نصاوبو ساروت API.",
        revokedBadge: "موقوف",
        activeBadge: "خدام",
        empty: "مازال ما كاين تا ساروت API.",
        neverUsed: "عمرُو ما تخدم",
        colName: "السمية",
        colPrefix: "البادئة",
        colScopes: "الصلاحيات",
        colStatus: "الحالة",
        colCreated: "تاريخ الإنشاء",
      },
      webhooks: {
        title: "Webhooks موقّعين بـ HMAC-SHA256",
        subtitle: "توصّل بالقرارات والمراجعات أوتوماتيك فالسيستيم ديال الشركة.",
        urlLabel: "رابط الاستقبال (https://...)",
        urlHelp: "كل طلب كيجي موقّع بـ X-Arbitra-Signature (sha256).",
        eventsLabel: "الأحداث",
        createBtn: "زيد Webhook",
        creatingBtn: "كيتزاد…",
        secretNotice: "الساروت السري HMAC (كيبان مرة وحدة):",
        deleteBtn: "مسح",
        confirmDelete: "بصح باغي تمسح هاد الـ Webhook؟ ما غيبقاوش يوصلوك الإشعارات.",
        errUrlEventsRequired: "دخل رابط HTTPS صحيح وختار حدث واحد على الأقل.",
        errCreateFailed: "ما قدرناش نزيدو الـ Webhook.",
        empty: "ما كاين تا Webhook.",
        lastStatus: "آخر حالة HTTP",
      },
      pack: {
        title: "إعدادات Policy Pack",
        thresholdsTitle: "حدود القرار",
        clausesTitle: "ربط الحالات ببنود الكونطرا",
        exclusionsTitle: "الحالات المستثناة",
        regulatoryTitle: "القانون المغربي",
      },
      audit: {
        title: "سجل التتبع الكامل (Audit Trail)",
        subtitle: "كل دوسي، قرار، مراجعة بشرية، ولا مسح ديال المعطيات (القانون 09-08) كيبقى مسجّل.",
        exportCsv: "تيليشارجي CSV",
        empty: "ما كاين تا حدث مسجّل.",
        colTime: "الوقت",
        colActor: "شكون",
        colAction: "شنو دار",
        colDetail: "التفاصيل",
      },
    },
    demoQuickCopy: "كوبي",
    demoCopied: "تْكوپى!",
  },
};

export function getSaasMessages(locale: Locale): SaasMessages {
  return SAAS_DICT[locale] ?? SAAS_DICT[DEFAULT_LOCALE];
}
