const cfg = window.STATS_CONFIG || {};
const REGION = cfg.region || 'us-east-1';
const CLIENT_ID = cfg.userPoolClientId || '';
const COGNITO_ENDPOINT = `https://cognito-idp.${REGION}.amazonaws.com/`;

async function cognitoRequest(target, body) {
  const response = await fetch(COGNITO_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-amz-json-1.1',
      'X-Amz-Target': target,
    },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || data.__type || 'Authentication request failed');
  }
  return data;
}

function parseJwtPayload(token) {
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(base64));
  } catch {
    return null;
  }
}

async function register(email, password) {
  return cognitoRequest('AWSCognitoIdentityProviderService.SignUp', {
    ClientId: CLIENT_ID,
    Username: email,
    Password: password,
    UserAttributes: [{ Name: 'email', Value: email }],
  });
}

async function confirmSignUp(email, code) {
  return cognitoRequest('AWSCognitoIdentityProviderService.ConfirmSignUp', {
    ClientId: CLIENT_ID,
    Username: email,
    ConfirmationCode: code,
  });
}

async function login(email, password) {
  const data = await cognitoRequest('AWSCognitoIdentityProviderService.InitiateAuth', {
    ClientId: CLIENT_ID,
    AuthFlow: 'USER_PASSWORD_AUTH',
    AuthParameters: { USERNAME: email, PASSWORD: password },
  });
  const res = data.AuthenticationResult;
  localStorage.setItem('idToken', res.IdToken);
  localStorage.setItem('accessToken', res.AccessToken);
  if (res.RefreshToken) localStorage.setItem('refreshToken', res.RefreshToken);
  return data;
}

async function forgotPassword(email) {
  return cognitoRequest('AWSCognitoIdentityProviderService.ForgotPassword', {
    ClientId: CLIENT_ID,
    Username: email,
  });
}

async function confirmPassword(email, code, newPassword) {
  return cognitoRequest('AWSCognitoIdentityProviderService.ConfirmForgotPassword', {
    ClientId: CLIENT_ID,
    Username: email,
    ConfirmationCode: code,
    Password: newPassword,
  });
}

async function refreshSession() {
  const rt = localStorage.getItem('refreshToken');
  if (!rt) return false;
  try {
    const data = await cognitoRequest('AWSCognitoIdentityProviderService.InitiateAuth', {
      ClientId: CLIENT_ID,
      AuthFlow: 'REFRESH_TOKEN_AUTH',
      AuthParameters: { REFRESH_TOKEN: rt },
    });
    const res = data.AuthenticationResult;
    if (res?.IdToken) {
      localStorage.setItem('idToken', res.IdToken);
      if (res.AccessToken) localStorage.setItem('accessToken', res.AccessToken);
      return true;
    }
  } catch {
    // fall through to clear tokens
  }
  logout(false);
  return false;
}

async function getValidIdToken() {
  let token = localStorage.getItem('idToken');
  if (!token) return null;
  const payload = parseJwtPayload(token);
  const now = Math.floor(Date.now() / 1000);
  if (!payload || (payload.exp && payload.exp - now < 60)) {
    const ok = await refreshSession();
    if (!ok) return null;
    token = localStorage.getItem('idToken');
  }
  return token;
}

async function authFetch(url, options = {}) {
  const token = await getValidIdToken();
  if (!token) {
    if (typeof window.showAuthView === 'function') window.showAuthView();
    throw new Error('Not authenticated');
  }
  const headers = { ...(options.headers || {}), Authorization: `Bearer ${token}` };
  let res = await fetch(url, { ...options, headers });
  if (res.status === 401) {
    const refreshed = await refreshSession();
    if (refreshed) {
      const nextToken = localStorage.getItem('idToken');
      res = await fetch(url, {
        ...options,
        headers: { ...(options.headers || {}), Authorization: `Bearer ${nextToken}` },
      });
    } else if (typeof window.showAuthView === 'function') {
      window.showAuthView();
    }
  }
  return res;
}

function isAuthenticated() {
  return !!localStorage.getItem('idToken');
}

function logout(redirect = true) {
  localStorage.removeItem('idToken');
  localStorage.removeItem('accessToken');
  localStorage.removeItem('refreshToken');
  if (redirect && typeof window.showAuthView === 'function') {
    window.showAuthView();
  }
}
