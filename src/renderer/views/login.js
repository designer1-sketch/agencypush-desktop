window.AgencyPushViews = window.AgencyPushViews || {};

window.AgencyPushViews.login = function loginView(root, props) {
  root.innerHTML = '';

  const wrap = document.createElement('section');
  wrap.className = 'view view-login';

  const title = document.createElement('h1');
  title.textContent = 'AgencyPush';

  const lede = document.createElement('p');
  lede.className = 'lede';
  lede.textContent = 'Sign in with your AgencyPush account.';

  const form = document.createElement('form');
  form.autocomplete = 'on';

  const emailLabel = document.createElement('label');
  emailLabel.textContent = 'Email';
  const email = document.createElement('input');
  email.type = 'email';
  email.name = 'email';
  email.required = true;
  email.autocomplete = 'username';
  emailLabel.appendChild(email);

  const passwordLabel = document.createElement('label');
  passwordLabel.textContent = 'Password';
  const password = document.createElement('input');
  password.type = 'password';
  password.name = 'password';
  password.required = true;
  password.minLength = 6;
  password.autocomplete = 'current-password';
  passwordLabel.appendChild(password);

  const error = document.createElement('p');
  error.className = 'error';
  error.hidden = true;

  const submit = document.createElement('button');
  submit.type = 'submit';
  submit.className = 'btn-primary';
  submit.textContent = 'Sign in';

  form.append(emailLabel, passwordLabel, error, submit);
  wrap.append(title, lede, form);
  root.appendChild(wrap);
  email.focus();

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    error.hidden = true;
    submit.disabled = true;
    submit.textContent = 'Signing in…';
    try {
      await props.onSubmit(email.value, password.value);
    } catch (err) {
      console.error('Login view submit failed', { err });
      error.textContent = err && err.message ? err.message : 'Sign in failed';
      error.hidden = false;
      submit.disabled = false;
      submit.textContent = 'Sign in';
    }
  });
};
