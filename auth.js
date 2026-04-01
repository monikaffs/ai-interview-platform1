// static/js/auth.js

async function syncWithFlask(user) {
    await fetch('/api/set_session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            id: user.id,
            email: user.email,
            name: user.user_metadata.full_name || "User"
        })
    });
}

// LOGIN SUBMIT
const loginForm = document.getElementById('loginForm');
if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = e.target.querySelector('button');
        btn.innerHTML = '<i class="fas fa-circle-notch fa-spin"></i> Verifying...';

        const { data, error } = await window.supabase.auth.signInWithPassword({
            email: document.getElementById('loginEmail').value,
            password: document.getElementById('loginPassword').value
        });

        if (error) {
            showToast(error.message, 'error');
            btn.innerHTML = 'Sign In';
        } else {
            await syncWithFlask(data.user);
            window.location.href = "/dashboard";
        }
    });
}

// SIGNUP SUBMIT
const signupForm = document.getElementById('signupForm');
if (signupForm) {
    signupForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = e.target.querySelector('button');
        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Creating...';

        const { data, error } = await window.supabase.auth.signUp({
            email: document.getElementById('signupEmail').value,
            password: document.getElementById('signupPassword').value,
            options: { data: { full_name: document.getElementById('signupName').value } }
        });

        if (error) {
            showToast(error.message, 'error');
            btn.innerHTML = 'Sign Up Now';
        } else {
            await syncWithFlask(data.user);
            showToast("Account created!", "success");
            window.location.href = "/dashboard";
        }
    });
}