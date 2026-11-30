// A fake OAuth popup, rendered as a <dialog> outside the React tree, the way a
// real popup window lives outside your app.
import { MOCK_USERS } from "./data";

export type SignInChoice =
  | { kind: "user"; username: string }
  | { kind: "cancel" }
  | { kind: "error" };

const CSS = `
.mock-signin{border:0;padding:0;border-radius:14px;width:min(380px,calc(100vw - 32px));
  box-shadow:0 24px 64px rgb(0 0 0/.35);font:14px/1.45 system-ui,sans-serif;
  color:#1d1f23;background:#fff;color-scheme:light}
.mock-signin::backdrop{background:rgb(15 18 25/.55);backdrop-filter:blur(2px)}
.mock-signin .bar{display:flex;align-items:center;gap:8px;padding:10px 14px;background:#f1f2f4;
  border-bottom:1px solid #e2e4e8;font:12px ui-monospace,monospace;color:#5b6170}
.mock-signin .bar span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mock-signin .bar button{border:0;background:none;font-size:18px;line-height:1;cursor:pointer;color:#5b6170}
.mock-signin .body{padding:20px 20px 16px}
.mock-signin h2{margin:0 0 2px;font-size:18px}
.mock-signin p.sub{margin:0 0 16px;color:#5b6170;font-size:13px}
.mock-signin .user{display:flex;flex-direction:column;align-items:flex-start;width:100%;
  padding:10px 12px;margin-bottom:8px;border:1px solid #d9dce1;border-radius:10px;background:#fff;
  cursor:pointer;text-align:left;font:inherit;color:inherit}
.mock-signin .user:hover,.mock-signin .user:focus-visible{border-color:#2f6fde;background:#f4f8ff;outline:none}
.mock-signin .user b{font-weight:600}
.mock-signin .user small{color:#5b6170}
.mock-signin .foot{display:flex;justify-content:space-between;gap:8px;margin-top:12px}
.mock-signin .link{border:0;background:none;padding:4px 0;font:inherit;font-size:13px;cursor:pointer;color:#2f6fde}
.mock-signin .link.danger{color:#b3261e}
`;

let styled = false;

export function openSignInDialog(portalUrl: string): Promise<SignInChoice> {
  if (!styled) {
    const style = document.createElement("style");
    style.textContent = CSS;
    document.head.append(style);
    styled = true;
  }

  return new Promise((resolve) => {
    const dialog = document.createElement("dialog");
    dialog.className = "mock-signin";
    dialog.setAttribute("aria-label", "Mock portal sign-in");

    const bar = document.createElement("div");
    bar.className = "bar";
    const addr = document.createElement("span");
    addr.textContent = `${portalUrl.replace(/\/+$/, "")}/sharing/oauth2/authorize`;
    const close = document.createElement("button");
    close.type = "button";
    close.setAttribute("aria-label", "Close");
    close.textContent = "×";
    bar.append(addr, close);

    const body = document.createElement("div");
    body.className = "body";
    body.innerHTML = `<h2>Mock portal sign-in</h2>
      <p class="sub">No real credentials. Pick a demo account.</p>`;

    for (const u of MOCK_USERS) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "user";
      const name = document.createElement("b");
      name.textContent = u.fullName;
      const meta = document.createElement("small");
      meta.textContent = `${u.username} · ${u.blurb}`;
      btn.append(name, meta);
      btn.addEventListener("click", () => finish({ kind: "user", username: u.username }));
      body.append(btn);
    }

    const foot = document.createElement("div");
    foot.className = "foot";
    const cancel = document.createElement("button");
    cancel.type = "button";
    cancel.className = "link";
    cancel.textContent = "Cancel";
    const fail = document.createElement("button");
    fail.type = "button";
    fail.className = "link danger";
    fail.textContent = "Simulate server error";
    foot.append(cancel, fail);
    body.append(foot);

    dialog.append(bar, body);

    let done = false;
    function finish(choice: SignInChoice) {
      if (done) return;
      done = true;
      dialog.close();
      dialog.remove();
      resolve(choice);
    }

    close.addEventListener("click", () => finish({ kind: "cancel" }));
    cancel.addEventListener("click", () => finish({ kind: "cancel" }));
    fail.addEventListener("click", () => finish({ kind: "error" }));
    dialog.addEventListener("cancel", () => finish({ kind: "cancel" })); // Esc
    dialog.addEventListener("click", (e) => {
      if (e.target === dialog) finish({ kind: "cancel" }); // backdrop
    });

    document.body.append(dialog);
    dialog.showModal();
  });
}
