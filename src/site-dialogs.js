let dialogQueue = Promise.resolve();

function ensureDialog() {
  let dialog = document.querySelector("#vitanova-action-dialog");
  if (dialog) return dialog;
  dialog = document.createElement("dialog");
  dialog.id = "vitanova-action-dialog";
  dialog.className = "vitanova-action-dialog";
  dialog.innerHTML = '<form class="vitanova-action-card" method="dialog"><p class="vitanova-action-eyebrow">STEPTOWN</p><h2 data-dialog-title></h2><p class="vitanova-action-message" data-dialog-message></p><label class="vitanova-action-field" data-dialog-field hidden><span data-dialog-label></span><span data-dialog-control></span></label><div class="vitanova-action-actions"><button type="button" class="vitanova-action-cancel" data-dialog-cancel>Cancel</button><button type="submit" class="vitanova-action-confirm" data-dialog-confirm>OK</button></div></form>';
  document.body.append(dialog);
  dialog.addEventListener("click", event => {
    if (event.target === dialog && dialog.open) dialog.close("cancel");
  });
  dialog.addEventListener("cancel", event => {
    // Normalize Escape/back gestures through the same close-result path.
    event.preventDefault();
    if (dialog.open) dialog.close("cancel");
  });
  return dialog;
}

function runVitanovaDialog({
  title="Please confirm",
  message="",
  confirmText="OK",
  cancelText="Cancel",
  danger=false,
  fieldLabel="",
  value="",
  placeholder="",
  inputType="text",
  options=null,
  min=null,
  step=null,
  required=false
}={}) {
  return new Promise(resolve => {
    const dialog = ensureDialog();
    const form = dialog.querySelector("form");
    const titleNode = dialog.querySelector("[data-dialog-title]");
    const messageNode = dialog.querySelector("[data-dialog-message]");
    const field = dialog.querySelector("[data-dialog-field]");
    const label = dialog.querySelector("[data-dialog-label]");
    const controlHost = dialog.querySelector("[data-dialog-control]");
    const confirm = dialog.querySelector("[data-dialog-confirm]");
    const cancel = dialog.querySelector("[data-dialog-cancel]");

    titleNode.textContent = title;
    messageNode.textContent = message;
    confirm.textContent = confirmText;
    cancel.textContent = cancelText;
    confirm.classList.toggle("danger", danger);
    confirm.disabled = false;
    cancel.disabled = false;
    controlHost.replaceChildren();
    field.hidden = !fieldLabel;
    label.textContent = fieldLabel;

    let control = null;
    if (fieldLabel) {
      if (Array.isArray(options) && options.length) {
        control = document.createElement("select");
        for (const option of options) {
          const node = document.createElement("option");
          node.value = String(option.value);
          node.textContent = String(option.label);
          control.append(node);
        }
        control.value = String(value ?? "");
      } else if (inputType === "textarea") {
        control = document.createElement("textarea");
        control.rows = 3;
        control.value = String(value ?? "");
        control.placeholder = placeholder;
      } else {
        control = document.createElement("input");
        control.type = inputType;
        control.value = String(value ?? "");
        control.placeholder = placeholder;
      }
      if (min !== null && "min" in control) control.min = String(min);
      if (step !== null && "step" in control) control.step = String(step);
      control.required = Boolean(required);
      if (inputType === "password") {
        const wrapper = document.createElement("span");
        wrapper.className = "vitanova-password-control";
        const toggle = document.createElement("button");
        toggle.type = "button";
        toggle.className = "vitanova-password-toggle";
        toggle.setAttribute("aria-label", "Show password");
        toggle.title = "Show password";
        const eye = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12s3.4-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.4 6.5-9.5 6.5S2.5 12 2.5 12Z"></path><circle cx="12" cy="12" r="2.8"></circle></svg>';
        const eyeOff = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18"></path><path d="M10.6 5.7A10.7 10.7 0 0 1 12 5.6c6.1 0 9.5 6.4 9.5 6.4a16 16 0 0 1-3.1 3.8"></path><path d="M6.2 6.8C3.9 8.3 2.5 12 2.5 12s3.4 6.4 9.5 6.4c1.4 0 2.6-.3 3.7-.8"></path><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"></path></svg>';
        toggle.innerHTML = eye;
        toggle.addEventListener("click", () => {
          const show = control.type === "password";
          control.type = show ? "text" : "password";
          toggle.innerHTML = show ? eyeOff : eye;
          toggle.setAttribute("aria-label", show ? "Hide password" : "Show password");
          toggle.title = show ? "Hide password" : "Show password";
          toggle.classList.toggle("is-visible", show);
        });
        wrapper.append(control, toggle);
        controlHost.append(wrapper);
      } else {
        controlHost.append(control);
      }
    }

    if (typeof dialog.showModal !== "function") {
      // Older embedded browsers do not implement <dialog>. Preserve the
      // action instead of leaving staff buttons inert in those browsers.
      const accepted = window.confirm(message || title);
      const result = !accepted ? null : (fieldLabel ? window.prompt(fieldLabel, String(value ?? "")) : true);
      resolve(result === null ? null : result);
      return;
    }

    let settled = false;
    const onClose = () => {
      if (settled) return;
      settled = true;
      const accepted = dialog.returnValue === "confirm";
      const result = accepted ? (fieldLabel ? control?.value ?? "" : true) : null;
      dialog.removeEventListener("close", onClose);
      resolve(result);
    };

    dialog.returnValue = "";
    dialog.addEventListener("close", onClose, { once:true });
    form.onsubmit = event => {
      event.preventDefault();
      if (control && !control.reportValidity()) return;
      if (dialog.open) dialog.close("confirm");
    };
    cancel.onclick = () => {
      if (dialog.open) dialog.close("cancel");
    };

    try {
      dialog.showModal();
      if (control) {
        control.focus();
        if (typeof control.select === "function" && inputType !== "select") control.select();
      } else {
        confirm.focus();
      }
    } catch (error) {
      dialog.removeEventListener("close", onClose);
      resolve(null);
      console.warn("Steptown action dialog could not be opened:", error);
    }
  });
}

function openVitanovaDialog(options) {
  // Serialize modal actions so rapid taps cannot replace the controls or
  // listeners of a dialog that is already waiting for a response.
  const next = dialogQueue.then(
    () => runVitanovaDialog(options),
    () => runVitanovaDialog(options)
  );
  dialogQueue = next.then(() => undefined, () => undefined);
  return next;
}

export function confirmVitanova(message, {title="Please confirm",confirmText="OK",cancelText="Cancel",danger=false}={}) {
  return openVitanovaDialog({title,message,confirmText,cancelText,danger});
}

export function promptVitanova(message, {
  title="Enter details",
  fieldLabel="Value",
  value="",
  placeholder="",
  inputType="text",
  options=null,
  min=null,
  step=null,
  required=false,
  confirmText="OK",
  cancelText="Cancel"
}={}) {
  return openVitanovaDialog({title,message,fieldLabel,value,placeholder,inputType,options,min,step,required,confirmText,cancelText});
}
