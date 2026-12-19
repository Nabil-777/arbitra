<#macro registrationLayout bodyClass="" displayInfo=false displayMessage=true displayRequiredFields=false displaySubtitle=false>
<#assign currentLang = (locale.currentLanguageTag)!'fr'>
<#assign pageDir = (currentLang == 'ar' || currentLang == 'ary')?then('rtl', 'ltr')>
<!DOCTYPE html>
<html lang="${currentLang}" dir="${pageDir}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex, nofollow">
  <title><#nested "title"> · ${realm.displayName!'Arbitra'}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+Arabic:wght@400;500;600;700&family=Roboto+Flex:opsz,wght@8..144,400..600&display=swap">
  <#if properties.styles?has_content>
    <#list properties.styles?split(' ') as style>
      <link href="${url.resourcesPath}/${style}" rel="stylesheet">
    </#list>
  </#if>
  <#if properties.scripts?has_content>
    <#list properties.scripts?split(' ') as script>
      <script src="${url.resourcesPath}/${script}" defer></script>
    </#list>
  </#if>
  <#if scripts??>
    <#list scripts as script>
      <script src="${script}" type="text/javascript"></script>
    </#list>
  </#if>
</head>
<body class="arb-body ${bodyClass}">
  <div class="arb-topbar">
    <#if realm.internationalizationEnabled && locale.supported?size gt 1>
      <nav class="arb-locales" aria-label="Language">
        <#list ['fr', 'en', 'ar', 'ary'] as ordered>
          <#list locale.supported as l>
            <#if l.languageTag == ordered>
              <#assign tag = l.languageTag>
              <#assign shortLabel = (tag == 'fr')?then('FR', (tag == 'en')?then('EN', (tag == 'ar')?then('عربية', (tag == 'ary')?then('دارجة', l.label))))>
              <a class="arb-locale-link" href="${l.url}" title="${l.label}"<#if currentLang == tag> aria-current="true"</#if>>
                ${shortLabel}
              </a>
            </#if>
          </#list>
        </#list>
      </nav>
    </#if>
    <button id="arb-theme-toggle" type="button" class="arb-icon-btn" data-label-light="${msg('themeLight')}" data-label-dark="${msg('themeDark')}" aria-label="${msg('themeDark')}">
      <svg data-icon="sun" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:none">
        <circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>
      </svg>
      <svg data-icon="moon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
      </svg>
    </button>
  </div>

  <main class="arb-stage">
    <section class="arb-card" aria-labelledby="arb-page-title">
      <header class="arb-header">
        <div class="arb-brand">
          <span class="arb-emblem" aria-hidden="true">
            <svg width="24" height="24" viewBox="0 0 32 32" fill="none">
              <path d="M16 5 6 27h4.4l1.8-4h7.6l1.8 4H26L16 5Zm-2.1 13.8L16 14l2.1 4.8h-4.2Z" fill="currentColor"/>
            </svg>
          </span>
          <span class="arb-wordmark">${realm.displayName!'Arbitra'}</span>
        </div>
        <h1 id="arb-page-title" class="arb-title"><#nested "header"></h1>
        <#if displaySubtitle>
          <p class="arb-subtitle">${msg("loginSubtitle")}</p>
        </#if>
      </header>

      <#if displayMessage && message?has_content && (message.type != 'warning' || !isAppInitiatedAction??)>
        <div class="arb-alert arb-alert--${message.type}" role="alert">
          <#if message.type == 'error'>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
            </svg>
          <#elseif message.type == 'success'>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>
            </svg>
          <#else>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>
            </svg>
          </#if>
          <span>${kcSanitize(message.summary)?no_esc}</span>
        </div>
      </#if>

      <#nested "form">

      <#if displayInfo>
        <#nested "info">
      </#if>

      <div class="arb-trust">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>
        </svg>
        <span>${msg("securityBadge")}</span>
      </div>
    </section>
  </main>

  <footer class="arb-footer">${msg("footerNote")}</footer>
</body>
</html>
</#macro>
