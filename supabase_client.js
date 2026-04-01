/**
 * AI Hire - Supabase Master Client
 * Purpose: Centralized connection for Auth, Database, and Storage.
 * Consistency Check: Matches Profiles, Jobs, and Sessions tables.
 */

// 1. CONFIGURATION
// Replace these with your actual keys from Supabase Dashboard > Settings > API
const SUPABASE_URL = 'https://isofuilekbgleahrxnkc.supabase.co'; 
const SUPABASE_ANON_KEY = 'sb_publishable_M7ZeZgexKOn82r8cXzfxdw_ZRNikdVp';

// 2. INITIALIZATION
const { createClient } = supabase;
const _supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Make it globally accessible for other scripts
window.supabase = _supabase;

/**
 * AUTHENTICATION HELPERS
 */

// Google Login Logic
async function signInWithGoogle() {
    const { data, error } = await _supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
            // Redirects to your Flask dashboard route after successful Google login
            redirectTo: window.location.origin + '/dashboard' 
        }
    });
    if (error) console.error("Google Auth Error:", error.message);
    return { data, error };
}

// Sign Out Logic
async function signOutUser() {
    const { error } = await _supabase.auth.signOut();
    if (!error) {
        window.location.href = '/login';
    } else {
        console.error("Logout Error:", error.message);
    }
}

/**
 * PROFILE DATA HELPERS
 */

// Fetch the current logged-in user's profile
async function getCurrentUserProfile() {
    const { data: { user } } = await _supabase.auth.getUser();
    
    if (!user) return null;

    const { data, error } = await _supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single();

    if (error) console.error("Error fetching profile:", error.message);
    return data;
}

// Update profile with the "Intelligence" fields from your UI
async function updateProfileIntelligence(profileData) {
    const { data: { user } } = await _supabase.auth.getUser();
    
    if (!user) throw new Error("No user logged in");

    // Mapping matches your UI: Role, Exp, Stack, Socials, Resume
    const { data, error } = await _supabase
        .from('profiles')
        .update({
            full_name: profileData.full_name,
            primary_role: profileData.primary_role,
            experience_level: profileData.experience_level,
            technical_stack: profileData.technical_stack, // JSONB Array
            custom_skills: profileData.custom_skills,     // JSONB Array
            opportunity_type: profileData.opportunity_type,
            location: profileData.location,
            github_url: profileData.github_url,
            linkedin_url: profileData.linkedin_url,
            phone_number: profileData.phone_number,
            resume_url: profileData.resume_url,           // PDF Link
            updated_at: new Date()
        })
        .eq('id', user.id);

    if (error) throw error;
    return data;
}

/**
 * STORAGE HELPERS
 */

// Upload Resume PDF to Supabase Storage
async function uploadResumeFile(file) {
    const { data: { user } } = await _supabase.auth.getUser();
    if (!user) return null;

    const fileExt = file.name.split('.').pop();
    const fileName = `${user.id}_${Math.random()}.${fileExt}`;
    const filePath = `resumes/${fileName}`;

    // 1. Upload file to 'resumes' bucket
    const { error: uploadError } = await _supabase.storage
        .from('resumes')
        .upload(filePath, file);

    if (uploadError) throw uploadError;

    // 2. Get the Public URL
    const { data } = _supabase.storage
        .from('resumes')
        .getPublicUrl(filePath);

    return data.publicUrl;
}

// Check if user is logged in on page load
_supabase.auth.onAuthStateChange((event, session) => {
    console.log("Auth Event:", event);
    if (event === 'SIGNED_OUT') {
        // Clear any local storage if needed
    }
});

function showToast(message, type = 'success') {
    let container = document.getElementById('toast-container');
    if (!container) {
        container = document.createElement('div');
        container.id = 'toast-container';
        document.body.appendChild(container);
    }
    const toast = document.createElement('div');
    toast.className = `premium-toast ${type}`;
    toast.innerHTML = `<i class="fas ${type==='success'?'fa-check-circle':'fa-exclamation-circle'}"></i><span>${message}</span>`;
    container.appendChild(toast);
    setTimeout(() => {
        toast.style.animation = 'toastSlideOut 0.4s ease forwards';
        setTimeout(() => toast.remove(), 400);
    }, 4000);
}

// static/js/supabase_client.js

// Ensure these functions are GLOBAL so buttons can see them
window.handleGoogleAuth = async function() {
    console.log("Google Auth Triggered...");
    const { data, error } = await window.supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
            // This MUST match your Supabase & Google Cloud Redirect URI
            redirectTo: window.location.origin + '/dashboard' 
        }
    });
    if (error) showToast("Google Login Failed: " + error.message, "error");
};

window.signOutUser = async function() {
    await window.supabase.auth.signOut();
    window.location.href = '/logout'; // Triggers Flask session clear
};

