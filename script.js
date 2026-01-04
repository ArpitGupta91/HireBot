const jobForm = document.getElementById('jobForm');
const fileInput = document.getElementById('fileInput');
const dropArea = document.getElementById('dropArea');
const fileList = document.getElementById('fileList');
const rankingResults = document.getElementById('rankingResults');
const consoleLogs = document.getElementById('consoleLogs');

// ==================== FILE UPLOAD ====================
dropArea.addEventListener('click', () => fileInput.click());
dropArea.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropArea.classList.add('active');
});
dropArea.addEventListener('dragleave', () => dropArea.classList.remove('active'));
dropArea.addEventListener('drop', (e) => {
    e.preventDefault();
    dropArea.classList.remove('active');
    fileInput.files = e.dataTransfer.files;
    updateFileList(fileInput.files);
});
fileInput.addEventListener('change', () => updateFileList(fileInput.files));

function updateFileList(files) {
    fileList.innerHTML = '';
    if (files.length > 0) {
        let listHtml = '<h3 style="margin-top: 10px;">Selected Files:</h3><ul>';
        for (const file of files) {
            listHtml += `<li>${file.name}</li>`;
        }
        listHtml += '</ul>';
        fileList.innerHTML = listHtml;
    }
}

// ==================== AGENT CLASSES ====================
class ResumeAgent {
    constructor(text_content) {
        this.text_content = text_content;
        this.name = "";
        this.skills = [];
        this.experience = 0;
    }
    act() {
        log("\n[ResumeAgent] Parsing content...");
        const lines = this.text_content.split('\n');
        for (const line of lines) {
            if (line.includes("Name:")) {
                const parts = line.split(":", 2);
                if (parts.length > 1) {
                    this.name = parts[1].trim();
                }
            } else if (line.includes("Skills:")) {
                const parts = line.split(":", 2);
                if (parts.length > 1) {
                    this.skills = parts[1].split(",").map(s => s.trim());
                }
            } else if (line.includes("Experience:")) {
                try {
                    const parts = line.split(":");
                    if (parts.length > 1) {
                        const exp_str = parts[1].trim().split(" ")[0];
                        this.experience = parseInt(exp_str);
                    }
                } catch (e) {
                    this.experience = 0;
                }
            }
        }
        log(`[ResumeAgent] Extracted for ${this.name}: Skills=${this.skills}, Experience=${this.experience} yrs`);
        return {
            name: this.name,
            skills: this.skills,
            experience: this.experience,
        };
    }
}

class JobAgent {
    constructor(job_title, required_skills, related_skills, min_exp, required_edu) {
        this.job_title = job_title;
        this.required_skills = required_skills;
        this.related_skills = related_skills;
        this.min_exp = min_exp;
        this.required_edu = required_edu;
    }
    act() {
        log(`\n[JobAgent] Job Opening: ${this.job_title}`);
        log(`[JobAgent] Must-have Skills: ${this.required_skills}`);
        log(`[JobAgent] Related Skills: ${this.related_skills}`);
        log(`[JobAgent] Min Experience: ${this.min_exp} yrs`);
        return {
            required_skills: this.required_skills,
            related_skills: this.related_skills,
            min_exp: this.min_exp,
            required_edu: this.required_edu
        };
    }
}

class ScoringAgent {
    constructor(job_info) {
        this.job_info = job_info;
    }
    act(candidate_info) {
        const req_skills = new Set(this.job_info.required_skills);
        const rel_skills = new Set(this.job_info.related_skills);
        const candidate_skills = new Set(candidate_info.skills);

        const req_matches = new Set([...req_skills].filter(x => candidate_skills.has(x)));
        const total_required = req_skills.size;
        const req_percent = total_required > 0 ? (req_matches.size / total_required) * 100 : 0;

        const rel_matches = new Set([...rel_skills].filter(x => candidate_skills.has(x)));
        const total_related = rel_skills.size;
        const rel_percent = total_related > 0 ? (rel_matches.size / (total_related + total_required)) * 50 : 0;

        const candidate_exp = candidate_info.experience;
        const min_exp = this.job_info.min_exp;
        let exp_adj = 0;
        if (candidate_exp >= min_exp) exp_adj = 10;
        else if (candidate_exp === 0) exp_adj = -10;
        else if (candidate_exp > 0 && candidate_exp < min_exp) exp_adj = -5;

        const score_percent = Math.max(0, Math.min(req_percent + rel_percent + exp_adj, 100));

        log(`[ScoringAgent] ${candidate_info.name} → ${score_percent.toFixed(2)}% match`);

        const matched_skills_list = [...new Set([...req_matches, ...rel_matches])];

        return {
            name: candidate_info.name,
            score: score_percent,
            matched_skills: matched_skills_list
        };
    }
}

class RankingAgent {
    act(scored_candidates) {
        log("\n[RankingAgent] Ranking candidates by % match...");
        const ranked = scored_candidates.sort((a, b) => b.score - a.score);
        ranked.forEach((c, i) => {
            log(`   ${i + 1}. ${c.name} → ${c.score.toFixed(2)}%`);
        });
        return ranked;
    }
}

class CommunicationAgent {
    act(top_candidates, n) {
        log("\n[CommunicationAgent] Sending interview invites...");
        for (let i = 0; i < n && i < top_candidates.length; i++) {
            const c = top_candidates[i];
            log(`   Interview scheduled with ${c.name}`);
        }
    }
}

// ==================== LOGGING ====================
function log(message) {
    consoleLogs.textContent += message + '\n';
}

// ==================== MAIN PIPELINE ====================
jobForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    consoleLogs.textContent = 'Starting pipeline... \n';
    rankingResults.innerHTML = '<p class="no-results">Processing...</p>';

    const files = fileInput.files;
    if (files.length === 0) {
        log("Error: No files selected to upload.");
        rankingResults.innerHTML = '<p class="no-results">No candidates processed yet</p>';
        return;
    }

    const job_info = {
        job_title: document.getElementById('jobTitle').value,
        required_skills: document.getElementById('requiredSkills').value.split(',').map(s => s.trim()),
        related_skills: document.getElementById('relatedSkills').value.split(',').map(s => s.trim()),
        min_exp: parseInt(document.getElementById('minExp').value),
        required_edu: document.getElementById('requiredEdu').value
    };

    const jobAgent = new JobAgent(job_info.job_title, job_info.required_skills, job_info.related_skills, job_info.min_exp, job_info.required_edu);
    const processed_job_info = jobAgent.act();

    const scoringAgent = new ScoringAgent(processed_job_info);
    const scored_candidates = [];

    for (const file of files) {
        try {
            const text_content = await file.text();
            const resumeAgent = new ResumeAgent(text_content);
            const candidate_info = resumeAgent.act();
            const scored_info = scoringAgent.act(candidate_info);
            scored_candidates.push(scored_info);
        } catch (error) {
            log(`[Error] Failed to process file ${file.name}: ${error.message}`);
        }
    }

    if (scored_candidates.length === 0) {
        log("\nNo candidates could be processed successfully.");
        rankingResults.innerHTML = '<p class="no-results">No candidates processed successfully.</p>';
        return;
    }

    const rankingAgent = new RankingAgent();
    const ranked_candidates = rankingAgent.act(scored_candidates);

    const invite_n = parseInt(document.getElementById('inviteN').value);
    const communicationAgent = new CommunicationAgent();
    communicationAgent.act(ranked_candidates, invite_n);

    log("\nPipeline finished.");

    let tableHTML = `
        <table id="rankingTable">
            <thead>
                <tr>
                    <th>Rank</th>
                    <th>Candidate</th>
                    <th>Matched Skills</th>
                    <th>Score</th>
                </tr>
            </thead>
            <tbody>
    `;
    ranked_candidates.forEach((candidate, index) => {
        tableHTML += `
            <tr>
                <td>${index + 1}</td>
                <td>${candidate.name}</td>
                <td>${candidate.matched_skills.join(', ')}</td>
                <td>${candidate.score.toFixed(2)}%</td>
            </tr>
        `;
    });
    tableHTML += '</tbody></table>';
    rankingResults.innerHTML = tableHTML;
});
