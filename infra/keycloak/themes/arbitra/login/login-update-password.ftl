<#import "template.ftl" as layout>
<@layout.registrationLayout displayMessage=!messagesPerField.existsError('password','password-confirm'); section>
  <#if section == "title">
    ${msg("updatePasswordTitle")}
  <#elseif section == "header">
    ${msg("updatePasswordTitle")}
  <#elseif section == "form">
    <form id="kc-passwd-update-form" class="arb-form" action="${url.loginAction}" method="post">
      <div class="arb-field">
        <div class="arb-field__control">
          <input
            id="password-new"
            class="arb-field__input arb-field__input--trailing"
            name="password-new"
            type="password"
            placeholder=" "
            autofocus
            autocomplete="new-password"
            aria-invalid="<#if messagesPerField.existsError('password','password-confirm')>true<#else>false</#if>"
          />
          <label for="password-new" class="arb-field__label">${msg("passwordNew")}</label>
          <button type="button" class="arb-icon-btn arb-field__toggle" data-password-toggle="password-new" data-label-show="${msg('showPassword')}" data-label-hide="${msg('hidePassword')}" aria-label="${msg('showPassword')}" aria-pressed="false">
            <svg data-eye="open" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>
            </svg>
            <svg data-eye="closed" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:none" aria-hidden="true">
              <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" y1="2" x2="22" y2="22"/>
            </svg>
          </button>
        </div>
        <#if messagesPerField.existsError('password')>
          <span class="arb-field__error" aria-live="polite">${kcSanitize(messagesPerField.get('password'))?no_esc}</span>
        </#if>
      </div>

      <div class="arb-field">
        <div class="arb-field__control">
          <input
            id="password-confirm"
            class="arb-field__input arb-field__input--trailing"
            name="password-confirm"
            type="password"
            placeholder=" "
            autocomplete="new-password"
            aria-invalid="<#if messagesPerField.existsError('password-confirm')>true<#else>false</#if>"
          />
          <label for="password-confirm" class="arb-field__label">${msg("passwordConfirm")}</label>
          <button type="button" class="arb-icon-btn arb-field__toggle" data-password-toggle="password-confirm" data-label-show="${msg('showPassword')}" data-label-hide="${msg('hidePassword')}" aria-label="${msg('showPassword')}" aria-pressed="false">
            <svg data-eye="open" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>
            </svg>
            <svg data-eye="closed" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:none" aria-hidden="true">
              <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" y1="2" x2="22" y2="22"/>
            </svg>
          </button>
        </div>
        <#if messagesPerField.existsError('password-confirm')>
          <span class="arb-field__error" aria-live="polite">${kcSanitize(messagesPerField.get('password-confirm'))?no_esc}</span>
        </#if>
      </div>

      <button class="arb-btn arb-btn--filled" type="submit">${msg("doSubmit")}</button>
    </form>
  </#if>
</@layout.registrationLayout>
