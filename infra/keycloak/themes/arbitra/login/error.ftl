<#import "template.ftl" as layout>
<@layout.registrationLayout displayMessage=false; section>
  <#if section == "title">
    ${msg("errorTitle")}
  <#elseif section == "header">
    ${msg("errorTitle")}
  <#elseif section == "form">
    <div class="arb-alert arb-alert--error" role="alert">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
      </svg>
      <span>${kcSanitize(message.summary)?no_esc}</span>
    </div>
    <#if skipLink??>
    <#else>
      <#if client?? && client.baseUrl?has_content>
        <a id="backToApplication" class="arb-btn arb-btn--tonal" href="${client.baseUrl}">${msg("backToApplication")}</a>
      </#if>
    </#if>
  </#if>
</@layout.registrationLayout>
