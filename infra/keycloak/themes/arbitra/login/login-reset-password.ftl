<#import "template.ftl" as layout>
<@layout.registrationLayout displayMessage=!messagesPerField.existsError('username'); section>
  <#if section == "title">
    ${msg("emailForgotTitle")}
  <#elseif section == "header">
    ${msg("emailForgotTitle")}
  <#elseif section == "form">
    <p class="arb-subtitle">${msg("emailInstruction")}</p>
    <form id="kc-reset-password-form" class="arb-form" action="${url.loginAction}" method="post">
      <#assign usernameLabel><#if !realm.loginWithEmailAllowed>${msg("username")}<#elseif !realm.registrationEmailAsUsername>${msg("usernameOrEmail")}<#else>${msg("email")}</#if></#assign>
      <div class="arb-field">
        <div class="arb-field__control">
          <input
            id="username"
            class="arb-field__input"
            name="username"
            type="text"
            placeholder=" "
            autofocus
            value="${(auth.attemptedUsername!'')}"
            aria-invalid="<#if messagesPerField.existsError('username')>true<#else>false</#if>"
          />
          <label for="username" class="arb-field__label">${usernameLabel}</label>
        </div>
        <#if messagesPerField.existsError('username')>
          <span class="arb-field__error" aria-live="polite">
            ${kcSanitize(messagesPerField.get('username'))?no_esc}
          </span>
        </#if>
      </div>
      <button class="arb-btn arb-btn--filled" type="submit">${msg("doSubmit")}</button>
      <a class="arb-btn arb-btn--outlined" href="${url.loginUrl}">${msg("backToLogin")}</a>
    </form>
  </#if>
</@layout.registrationLayout>
