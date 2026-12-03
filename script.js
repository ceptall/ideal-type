const genderSelectionArea = document.getElementById('gender-selection');
const questionArea = document.getElementById('question-area');
const resultButton = document.getElementById('result-button');
const resultArea = document.getElementById('result-area');
const maleButton = document.getElementById('gender-male');
const femaleButton = document.getElementById('gender-female');

let currentQuestionIndex = 0;
const userAnswers = {};
let userGender = ''; // 'male' or 'female'

// The age question has been removed.
const questions = [
    {
        question: "주말에 집에서 보내는 완벽한 하루는?",
        options: { "A": "하루 종일 침대에서 뒹굴뒹굴", "B": "좋아하는 영화나 드라마 정주행", "C": "새로운 레시피로 요리 도전", "D": "대청소 및 집안일" },
        key: "weekend"
    },
    {
        question: "친한 친구와 약속이 취소됐을 때 나는?",
        options: { "A": "집에서 푹 쉬면서 에너지를 충전한다", "B": "아쉬운 마음에 다른 친구에게 연락해본다", "C": "“아싸! 자유다!”를 외치며 혼자만의 시간을 즐긴다", "D": "갑자기 생긴 자유시간에 뭘 할지 고민한다" },
        key: "cancelledPlan"
    },
    {
        question: "나는 새로운 사람을 만날 때...",
        options: { "A": "사람 만나는 건 너무 어려워...", "B": "상대방의 이야기를 잘 들어주는 편이다", "C": "낯을 가리지만 친해지면 활발해진다", "D": "먼저 말을 걸며 대화를 주도하는 편이다" },
        key: "meetingPeople"
    },
    {
        question: "연인과 갈등이 생겼을 때, 나는 어떻게 해결하고 싶나요?",
        options: { "A": "상대방이 먼저 사과해주길 바란다", "B": "충분히 생각할 시간을 가진 뒤 대화하고 싶다", "C": "맛있는 음식을 먹으며 자연스럽게 화해하고 싶다", "D": "바로 대화로 풀어나가야 한다" },
        key: "conflict"
    }
];

const maleResults = {
    "20s": {
        "A": { name: "로운", description: "소년미와 어른미를 동시에 갖춘, 부드러운 카리스마의 소유자. 당신의 순수한 면을 알아보고 따뜻하게 감싸줄 사람입니다.", imageUrl: "images/male/Rowoon.png" },
        "B": { name: "남주혁", description: "유머러스하고 재치있는 입담으로 대화를 이끌어가는, 지적인 매력의 소유자. 함께 있으면 시간 가는 줄 모르는 즐거움을 선사합니다.", imageUrl: "images/male/NamJoohyuk.png" },
        "C": { name: "차은우", description: "다정다감한 눈빛과 헌신적인 모습으로 당신의 마음을 편안하게 해주는 해결사. 안정적인 관계에서 오는 행복을 느끼게 해줄 사람입니다.", imageUrl: "images/male/ChaEunwoo.png" },
        "D": { name: "송강", description: "언제나 에너지가 넘치고 새로운 도전을 즐기는, 열정적인 사랑꾼. 당신의 삶에 예측 불가능한 즐거움과 활기를 불어넣어 줄 매력적인 인물입니다.", imageUrl: "images/male/SongKang.png" }
    },
    "30s": {
        "A": { name: "김수현", description: "소년미와 어른미를 동시에 갖춘, 부드러운 카리스마의 소유자. 당신의 순수한 면을 알아보고 따뜻하게 감싸줄 사람입니다.", imageUrl: "images/male/KimSoohyun.png" },
        "B": { name: "박서준", description: "유머러스하고 재치있는 입담으로 대화를 이끌어가는, 지적인 매력의 소유자. 함께 있으면 시간 가는 줄 모르는 즐거움을 선사합니다.", imageUrl: "images/male/ParkSeojun.png" },
        "C": { name: "정해인", description: "다정다감한 눈빛과 헌신적인 모습으로 당신의 마음을 편안하게 해주는 해결사. 안정적인 관계에서 오는 행복을 느끼게 해줄 사람입니다.", imageUrl: "images/male/JungHaein.png" },
        "D": { name: "지창욱", description: "언제나 에너지가 넘치고 새로운 도전을 즐기는, 열정적인 사랑꾼. 당신의 삶에 예측 불가능한 즐거움과 활기를 불어넣어 줄 매력적인 인물입니다.", imageUrl: "images/male/JiChangwook.png" }
    },
    "40s+": {
        "A": { name: "현빈", description: "소년미와 어른미를 동시에 갖춘, 부드러운 카리스마의 소유자. 당신의 순수한 면을 알아보고 따뜻하게 감싸줄 사람입니다.", imageUrl: "images/male/HyunBin.png" },
        "B": { name: "이동욱", description: "유머러스하고 재치있는 입담으로 대화를 이끌어가는, 지적인 매력의 소유자. 함께 있으면 시간 가는 줄 모르는 즐거움을 선사합니다.", imageUrl: "images/male/LeeDongwook.png" },
        "C": { name: "조인성", description: "다정다감한 눈빛과 헌신적인 모습으로 당신의 마음을 편안하게 해주는 해결사. 안정적인 관계에서 오는 행복을 느끼게 해줄 사람입니다.", imageUrl: "images/male/JoInsung.png" },
        "D": { name: "공유", description: "언제나 에너지가 넘치고 새로운 도전을 즐기는, 열정적인 사랑꾼. 당신의 삶에 예측 불가능한 즐거움과 활기를 불어넣어 줄 매력적인 인물입니다.", imageUrl: "images/male/GongYoo.png" }
    }
};

const femaleResults = {
    "20s": {
        "A": { name: "김유정", description: "맑고 순수한 영혼으로 당신의 보호본능을 자극하는 사랑스러운 사람. 엉뚱한 모습마저도 사랑스럽게 느껴지게 만드는 매력의 소유자입니다.", imageUrl: "images/female/KimYoojung.png" },
        "B": { name: "고윤정", description: "지적인 대화와 재치 있는 유머로 당신의 마음을 사로잡을, 깊이 있는 매력의 소유자. 보면 볼수록 새로운 매력을 발견하게 되는 사람입니다.", imageUrl: "images/female/GoYounjung.png" },
        "C": { name: "고민시", description: "따뜻한 마음씨와 헌신적인 사랑으로 당신의 곁을 든든하게 지켜줄 해결사. 그녀와 함께라면 어떤 어려움도 헤쳐나갈 수 있을 것 같은 안정감을 줍니다.", imageUrl: "images/female/GoMinsi.png" },
        "D": { name: "한소희", description: "열정적이고 에너지 넘치는 모습으로 당신의 삶에 새로운 활력을 불어넣어 줄 사람. 때로는 즉흥적이지만, 그 모습마저도 거부할 수 없는 매력으로 다가옵니다.", imageUrl: "images/female/HanSohee.png" }
    },
    "30s": {
        "A": { name: "아이유", description: "맑고 순수한 영혼으로 당신의 보호본능을 자극하는 사랑스러운 사람. 엉뚱한 모습마저도 사랑스럽게 느껴지게 만드는 매력의 소유자입니다.", imageUrl: "images/female/IU.png" },
        "B": { name: "김고은", description: "지적인 대화와 재치 있는 유머로 당신의 마음을 사로잡을, 깊이 있는 매력의 소유자. 보면 볼수록 새로운 매력을 발견하게 되는 사람입니다.", imageUrl: "images/female/KimGoeun.png" },
        "C": { name: "박보영", description: "따뜻한 마음씨와 헌신적인 사랑으로 당신의 곁을 든든하게 지켜줄 해결사. 그녀와 함께라면 어떤 어려움도 헤쳐나갈 수 있을 것 같은 안정감을 줍니다.", imageUrl: "images/female/ParkBoyoung.png" },
        "D": { name: "서현진", description: "열정적이고 에너지 넘치는 모습으로 당신의 삶에 새로운 활력을 불어넣어 줄 사람. 때로는 즉흥적이지만, 그 모습마저도 거부할 수 없는 매력으로 다가옵니다.", imageUrl: "images/female/SeoHyunjin.png" }
    },
    "40s+": {
        "A": { name: "손예진", description: "맑고 순수한 영혼으로 당신의 보호본능을 자극하는 사랑스러운 사람. 엉뚱한 모습마저도 사랑스럽게 느껴지게 만드는 매력의 소유자입니다.", imageUrl: "images/female/SonYejin.png" },
        "B": { name: "전지현", description: "지적인 대화와 재치 있는 유머로 당신의 마음을 사로잡을, 깊이 있는 매력의 소유자. 보면 볼수록 새로운 매력을 발견하게 되는 사람입니다.", imageUrl: "images/female/JunJihyun.png" },
        "C": { name: "김혜수", description: "따뜻한 마음씨와 헌신적인 사랑으로 당신의 곁을 든든하게 지켜줄 해결사. 그녀와 함께라면 어떤 어려움도 헤쳐나갈 수 있을 것 같은 안정감을 줍니다.", imageUrl: "images/female/KimHyesoo.png" },
        "D": { name: "송혜교", description: "열정적이고 에너지 넘치는 모습으로 당신의 삶에 새로운 활력을 불어넣어 줄 사람. 때로는 즉흥적이지만, 그 모습마저도 거부할 수 없는 매력으로 다가옵니다.", imageUrl: "images/female/SongHyekyo.png" }
    }
};

function calculateResult() {
    // 1. Infer Age Group
    const ageScores = { youthful: 0, balanced: 0, mature: 0 };
    const ageLogic = {
        weekend: { A: 'youthful', B: 'balanced', C: 'balanced', D: 'mature' },
        cancelledPlan: { A: 'mature', B: 'youthful', C: 'youthful', D: 'balanced' },
        meetingPeople: { A: 'youthful', B: 'mature', C: 'balanced', D: 'youthful' },
        conflict: { A: 'youthful', B: 'mature', C: 'balanced', D: 'balanced' }
    };

    for (const questionKey in ageLogic) {
        const userAnswer = userAnswers[questionKey];
        if (userAnswer) {
            const ageGroup = ageLogic[questionKey][userAnswer];
            if (ageGroup) {
                ageScores[ageGroup]++;
            }
        }
    }

    let inferredAgeGroup = '30s'; // Default
    if (ageScores.youthful > ageScores.balanced && ageScores.youthful > ageScores.mature) {
        inferredAgeGroup = '20s';
    } else if (ageScores.mature > ageScores.youthful && ageScores.mature > ageScores.balanced) {
        inferredAgeGroup = '40s+';
    } else {
        inferredAgeGroup = '30s';
    }

    // 2. Determine Personality Type (A, B, C, D)
    const personalityCounts = { "A": 0, "B": 0, "C": 0, "D": 0 };
    const personalityLogic = { // Direct mapping from answer to personality type
        weekend:       { "A":"A", "B":"B", "C":"C", "D":"D" },
        cancelledPlan: { "A":"A", "B":"B", "C":"C", "D":"D" },
        meetingPeople: { "A":"A", "B":"B", "C":"C", "D":"D" },
        conflict:      { "A":"A", "B":"B", "C":"C", "D":"D" },
    };

    // This logic is flawed. Let's revert to the original counting logic for personality.
    // The original questions are already mapped to A, B, C, D in a mixed way.
    const finalPersonalityCounts = { "A": 0, "B": 0, "C": 0, "D": 0 };
    for (const key in userAnswers) {
        const personalityType = userAnswers[key];
        finalPersonalityCounts[personalityType]++;
    }
    
    let maxCount = 0;
    let resultType = "";
    for (const type in finalPersonalityCounts) {
        if (finalPersonalityCounts[type] > maxCount) {
            maxCount = finalPersonalityCounts[type];
            resultType = type;
        }
    }
    if (!resultType) { resultType = "A"; } // Default if tie or no answers

    // 3. Combine and get result
    const resultSet = userGender === 'male' ? femaleResults[inferredAgeGroup] : maleResults[inferredAgeGroup];
    // Carry the inferred age group along with the person data so the result
    // screen can print the right wording (the image path does not contain it).
    return { ...resultSet[resultType], ageGroup: inferredAgeGroup };
}

const ageGroupLabels = {
    "20s": "20대",
    "30s": "30대",
    "40s+": "40대 이상"
};

function displayQuestion() {
    if (currentQuestionIndex < questions.length) {
        const currentQuestion = questions[currentQuestionIndex];
        let optionsHTML = "";
        // The data-key for the options should be A, B, C, D as defined in the question's options.
        // But the previous script was flawed. Let's correct it here.
        // The `userAnswers` stores the personality type (A, B, C, D), not the literal answer.
        // The `questions` object needs to be re-read to see how the mapping was done.
        // Let's re-examine the original question structure.
        /*
            e.g., weekend: options: { "A": "하루 종일...", "B": "좋아하는...", ... }
            The key of the option IS the personality type. This is correct.
        */
        for (const key in currentQuestion.options) {
            optionsHTML += `<button class="btn btn-outline-secondary" data-key="${key}">${currentQuestion.options[key]}</button>`;
        }

        questionArea.innerHTML = `
            <div class="progress mb-4">
                <div class="progress-bar" role="progressbar" style="width: ${((currentQuestionIndex + 1) / questions.length) * 100}%;" aria-valuenow="${((currentQuestionIndex + 1) / questions.length) * 100}" aria-valuemin="0" aria-valuemax="100"></div>
            </div>
            <div class="question">
                <p class="lead">${currentQuestion.question}</p>
                <div class="options d-grid gap-2">
                    ${optionsHTML}
                </div>
            </div>
        `;

        const optionButtons = questionArea.querySelectorAll('.options button');
        optionButtons.forEach(button => {
            button.addEventListener('click', (e) => {
                userAnswers[currentQuestion.key] = e.target.getAttribute('data-key');
                currentQuestionIndex++;
                displayQuestion();
            });
        });
    } else {
        questionArea.style.display = 'none';
        resultButton.style.display = 'block';
    }
}

function showResult() {
    const result = calculateResult();
    const ageGroupText = ageGroupLabels[result.ageGroup] || "";


    resultArea.innerHTML = `
        <h2 class="fw-bold">당신의 이상형은...</h2>
        <h3 class="display-5 my-3">${result.name}</h3>
        <div class="card my-4">
            <div class="card-body">
                <div class="row align-items-center">
                    <div class="col-md-4">
                        <img src="${result.imageUrl}" class="img-fluid rounded" alt="${result.name}" onerror="this.onerror=null;this.src='images/placeholder.svg';">
                    </div>
                    <div class="col-md-8 text-start">
                        <p class="card-text">${result.description}</p>
                    </div>
                </div>
            </div>
        </div>
        <div class="alert alert-info mt-4" role="alert">
            당신은 <strong>${ageGroupText}</strong> 감성의 이상형을 선호하는 경향이 있네요!
        </div>
        <button class="btn btn-primary mt-3" onclick="location.reload()">다시하기</button>
    `;
    resultButton.style.display = 'none';
}

function startQuiz(gender) {
    userGender = gender;
    genderSelectionArea.style.display = 'none';
    questionArea.style.display = 'block';
    displayQuestion();
}

maleButton.addEventListener('click', () => startQuiz('male'));
femaleButton.addEventListener('click', () => startQuiz('female'));
resultButton.addEventListener('click', showResult);