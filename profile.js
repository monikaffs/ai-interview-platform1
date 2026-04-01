function saveProfile() {
    const name = document.getElementById("prof-name")?.value;
    const email = document.getElementById("prof-email")?.value;
    const skills = Array.from(document.querySelectorAll(".skill-chip.active")).map(s => s.innerText);

    fetch("/update_profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, skills })
    }).then(() => showToast("Profile Updated!", "success"));
}

document.querySelectorAll(".skill-chip").forEach(chip => {
    chip.addEventListener("click", () => chip.classList.toggle("active"));
});

// static/js/profile.js

async function loadProfileData() {
    const { data: { user } } = await window.supabase.auth.getUser();
    
    const { data: profile, error } = await window.supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single();

    if (profile) {
        // Map Database to UI Input IDs
        if(document.getElementById('prof-name')) document.getElementById('prof-name').value = profile.full_name || '';
        if(document.getElementById('prof-role')) document.getElementById('prof-role').value = profile.primary_role || '';
        if(document.getElementById('prof-exp')) document.getElementById('prof-exp').value = profile.experience_level || '';
        if(document.getElementById('prof-location')) document.getElementById('prof-location').value = profile.location || '';
        
        // Handle Skills Chips
        if (profile.technical_stack) {
            profile.technical_stack.forEach(skill => {
                const chip = Array.from(document.querySelectorAll('.skill-chip'))
                                  .find(c => c.innerText === skill);
                if (chip) chip.classList.add('active');
            });
        }

        // Show Resume Filename
        if (profile.resume_url) {
            document.getElementById('file-name-display').innerText = "Active Resume: " + profile.resume_url.split('/').pop();
        }
    }
}

document.addEventListener('DOMContentLoaded', loadProfileData);

