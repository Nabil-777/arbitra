<#import "template.ftl" as layout>
<@layout.registrationLayout displayMessage=!messagesPerField.existsError('username','password') displayInfo=false displaySubtitle=true; section>
  <#if section == "title">
    ${msg("loginAccountTitle")}
  <#elseif section == "header">
    ${msg("loginAccountTitle")}
  <#elseif section == "form">
    <#if realm.password>
      <form id="kc-form-login" class="arb-form" action="${url.loginAction}" method="post">
        <#if !usernameHidden??>
          <#assign usernameLabel><#if !realm.loginWithEmailAllowed>${msg("username")}<#elseif !realm.registrationEmailAsUsername>${msg("usernameOrEmail")}<#else>${msg("email")}</#if></#assign>
          <div class="arb-field">
            <div class="arb-field__control">
              <input
                id="username"
                class="arb-field__input"
                name="username"
                value="${(login.username!'')}"
                type="text"
                placeholder=" "
                autofocus
                autocomplete="username"
                aria-invalid="<#if messagesPerField.existsError('username','password')>true<#else>false</#if>"
              />
              <label for="username" class="arb-field__label">${usernameLabel}</label>
            </div>
            <#if messagesPerField.existsError('username','password')>
              <span id="input-error" class="arb-field__error" aria-live="polite">
                ${kcSanitize(messagesPerField.getFirstError('username','password'))?no_esc}
              </span>
            </#if>
          </div>
        </#if>

        <div class="arb-field">
          <div class="arb-field__control">
            <input
              id="password"
              class="arb-field__input arb-field__input--trailing"
              name="password"
              type="password"
              placeholder=" "
              autocomplete="current-password"
              aria-invalid="<#if messagesPerField.existsError('username','password')>true<#else>false</#if>"
            />
            <label for="password" class="arb-field__label">${msg("password")}</label>
            <button
              type="button"
              class="arb-icon-btn arb-field__toggle"
              data-password-toggle="password"
              data-label-show="${msg('showPassword')}"
              data-label-hide="${msg('hidePassword')}"
              aria-label="${msg('showPassword')}"
              aria-pressed="false"
            >
              <svg data-eye="open" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>
              </svg>
              <svg data-eye="closed" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:none" aria-hidden="true">
                <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" y1="2" x2="22" y2="22"/>
              </svg>
            </button>
          </div>
        </div>

        <#if (realm.rememberMe && !usernameHidden??) || realm.resetPasswordAllowed>
          <div class="arb-row">
            <#if realm.rememberMe && !usernameHidden??>
              <label class="arb-checkbox">
                <input id="rememberMe" name="rememberMe" type="checkbox"<#if login.rememberMe??> checked</#if> />
                <span>${msg("rememberMe")}</span>
              </label>
            <#else>
              <span></span>
            </#if>
            <#if realm.resetPasswordAllowed>
              <a class="arb-link" href="${url.loginResetCredentialsUrl}">${msg("doForgotPassword")}</a>
            </#if>
          </div>
        </#if>

        <input type="hidden" id="id-hidden-input" name="credentialId"<#if auth.selectedCredential?has_content> value="${auth.selectedCredential}"</#if> />
        <button id="kc-login" class="arb-btn arb-btn--filled" name="login" type="submit">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><polyline points="10 17 15 12 10 7"/><line x1="15" y1="12" x2="3" y2="12"/>
          </svg>
          <span>${msg("doLogIn")}</span>
        </button>
      </form>
    </#if>
  </#if>
</@layout.registrationLayout>
