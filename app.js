let mode = "auto"; // normal 또는 auto
let hanjaData = [];
let masterLines = [];

let currentIndex = 0;
let currentStage = 1; // 현재 단계 기억
let currentWeek = 1;

function shuffleHanja() {
  for (let i = hanjaData.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [hanjaData[i], hanjaData[j]] = [hanjaData[j], hanjaData[i]];
  }
  currentIndex = 0; // 섞은 후 첫 글자부터 시작
}

document.addEventListener("DOMContentLoaded", async () => {
  try {
    masterLines = await loadMasterSheet();
    currentWeek = getWeekNumber(masterLines.length);
    selectHanjaData();
    if (hanjaData.length === 0) throw new Error("선택한 회차에 학습 데이터가 없습니다.");
    populateWeekSelector(masterLines.length);
    updateTabTitle();
    document.querySelectorAll(".menu button, #shuffle-icon, #week-select")
      .forEach(element => { element.disabled = false; });
  } catch (error) {
    console.error("학습 데이터를 불러오지 못했습니다.", error);
    document.getElementById("week-select").replaceChildren(new Option("불러오기 실패"));
    document.getElementById("load-error").hidden = false;
    return;
  }

  const shuffleIcon = document.getElementById("shuffle-icon");
  if (shuffleIcon) {
    shuffleIcon.onclick = () => {
      shuffleHanja();
      shuffleIcon.classList.add("shake");
      setTimeout(() => shuffleIcon.classList.remove("shake"), 500);
      if (currentStage > 0) {
        showCurrentStage();
      }
    };
  }
});

function getWeekNumber(totalWeeks) {
  const params = new URLSearchParams(window.location.search);
  const match = /^Week(\d+)$/i.exec(params.get("week") || "");
  const weekNumber = match ? Number(match[1]) : 1;
  return Number.isInteger(weekNumber) && weekNumber >= 1 && weekNumber <= totalWeeks
    ? weekNumber
    : 1;
}

// 마스터 시트 로드
async function loadMasterSheet() {
  const response = await fetch("master_week-1-50.csv");
  if (!response.ok) throw new Error(`학습 데이터 요청 실패: ${response.status}`);
  const text = await response.text();
  if (!text.trim()) throw new Error("학습 데이터가 비어 있습니다.");
  const lines = text.trim().split(/\r?\n/);
  return lines; // 각 행이 주차별 데이터
}

function getReviewStartWeek() {
  return Math.max(1, currentWeek - 9);
}

function getScopeLabel() {
  return `${currentWeek}회차`;
}

function selectHanjaData() {
  hanjaData = parseWeekData(masterLines[currentWeek - 1]);
}

function getRecentReviewData() {
  return masterLines
    .slice(getReviewStartWeek() - 1, currentWeek)
    .flatMap(line => parseWeekData(line));
}

// 특정 주차 데이터 파싱
function parseWeekData(line) {
  const parts = (line || "").split(",");
  const allData = [];

  for (let i = 0; i < parts.length; i += 3) {
    const char = parts[i]?.trim();
    const readingRaw = parts[i + 1]?.trim();
    const level = parts[i + 2]?.trim();

    if (char) {
      // 음훈이 여러 개일 경우 '|'로 분리해서 배열로 저장
      const readings = readingRaw.split("|").map(r => r.trim());
      allData.push({ char, readings, level });
    }
  }

  return allData;
}

function populateWeekSelector(totalWeeks) {
  const select = document.getElementById("week-select");
  select.innerHTML = "";

  for (let weekNumber = 1; weekNumber <= totalWeeks; weekNumber++) {
    const option = document.createElement("option");
    option.value = String(weekNumber);
    option.textContent = `${weekNumber}회차`;
    select.appendChild(option);
  }

  select.value = String(currentWeek);
  select.addEventListener("change", () => {
    const url = new URL(window.location.href);
    url.searchParams.set("week", `Week${String(select.value).padStart(2, "0")}`);
    window.location.assign(url);
  });
}

function updateTabTitle() {
  document.title = `한자 학습 프로그램 - ${getScopeLabel()}`;
}

function startStage(stageNum) {
  currentStage = stageNum;
  currentIndex = 0; // 새 단계 시작 시 첫 글자부터

  document.getElementById('home').classList.add('hidden');
  document.getElementById('stage').classList.remove('hidden');

  const title = document.getElementById('stage-main-title');
  const subtitle = document.getElementById('stage-subtitle');
  const content = document.getElementById('stage-content');

  content.innerHTML = "";

  switch(stageNum) {
    case 1:
      title.innerText = "1단계: 한자 애니메이션";
      subtitle.innerText = `${getScopeLabel()} · 획순 애니메이션과 음훈 보기`;
      showStage1(hanjaData[currentIndex]);
      break;
    case 2:
      title.innerText = "2단계: 한자 → 음훈 퀴즈";
      subtitle.innerText = `${getScopeLabel()} · 한자를 보고 올바른 음훈을 선택하세요.`;
      showStage2(hanjaData[currentIndex], hanjaData);
      break;
    case 3:
      title.innerText = "3단계: 음훈 → 한자 퀴즈";
      subtitle.innerText = `${getScopeLabel()} · 음훈을 보고 올바른 한자를 선택하세요.`;
      showStage3(hanjaData[currentIndex], hanjaData);
      break;
    case 4:
      title.innerText = "4단계: 암기카드";
      subtitle.innerText = `${getScopeLabel()} · 한자와 음훈을 번갈아 확인하세요.`;
      showStage4(hanjaData);
      break;
    case 5: {
      const reviewData = getRecentReviewData();
      const startWeek = getReviewStartWeek();
      title.innerText = "5단계: 최근 100자 누적카드";
      subtitle.innerText = `${startWeek}~${currentWeek}회차 · ${reviewData.length}자를 20자씩 복습하세요.`;
      showStage5(reviewData);
      break;
    }
  }
}

function goHome() {
  document.getElementById('home').classList.remove('hidden');
  document.getElementById('stage').classList.add('hidden');
}

// 진행 상황 표시 (텍스트 방식)
function updateProgress() {
  let progressDiv = document.getElementById("progress");
  if (!progressDiv) {
    progressDiv = document.createElement("div");
    progressDiv.id = "progress";
    progressDiv.className = "progress-indicator";
    document.getElementById("stage").insertBefore(progressDiv, document.getElementById("stage-content"));
  }
  progressDiv.hidden = false;
  progressDiv.textContent = `${currentIndex + 1} / ${hanjaData.length}`;
}

// 네비게이션 화살표
function hideArrows() {
  document.getElementById("prevArrow").style.visibility = "hidden";
  document.getElementById("nextArrow").style.visibility = "hidden";
}

function showArrows() {
  updateArrows();
}

function updateArrows() {
  const prevArrow = document.getElementById("prevArrow");
  const nextArrow = document.getElementById("nextArrow");

  if (currentIndex > 0) {
    prevArrow.style.visibility = "visible";
    prevArrow.onclick = () => {
      currentIndex--;
      showCurrentStage();
    };
  } else {
    prevArrow.style.visibility = "hidden";
    prevArrow.onclick = null;
  }

  if (currentIndex < hanjaData.length - 1) {
    nextArrow.style.visibility = "visible";
    nextArrow.onclick = () => {
      currentIndex++;
      showCurrentStage();
    };
  } else {
    nextArrow.style.visibility = "hidden";
    nextArrow.onclick = null;
  }
}

// 현재 단계 화면 다시 표시
function showCurrentStage() {
  switch (currentStage) {
    case 1:
      showStage1(hanjaData[currentIndex]);
      break;
    case 2:
      showStage2(hanjaData[currentIndex], hanjaData);
      break;
    case 3:
      showStage3(hanjaData[currentIndex], hanjaData);
      break;
    case 4:
      showStage4(hanjaData);
      break;
    case 5:
      showStage5(getRecentReviewData());
      break;
  }
}

// 전역 변수로 flag 선언
let animationDone = false;

// 1단계: 한자 애니메이션 (모바일 대응)
function showStage1(charObj) {
  const stageContent = document.getElementById("stage-content");
  stageContent.innerHTML = "";

  if (!charObj) return;

  updateProgress();
  hideArrows();
  document.querySelector(".stage4-controls").classList.add("hidden");

  const container = document.createElement("div");
  container.className = "hanja-container";

  const hanziDiv = document.createElement("div");
  hanziDiv.id = "hanzi-character";
  container.appendChild(hanziDiv);

  // 음훈 표시
  const readingDiv = document.createElement("div");
  readingDiv.className = "hanja-reading";
  if (charObj.readings.length === 1) {
    const span = document.createElement("span");
    span.textContent = charObj.readings[0].trim();
    readingDiv.appendChild(span);
  } else {
    charObj.readings.forEach(r => {
      const line = document.createElement("div");
      line.textContent = r.trim();
      readingDiv.appendChild(line);
    });
  }
  readingDiv.style.visibility = "hidden";
  const infoDiv = document.createElement("div");
  infoDiv.className = "hanja-info";
  infoDiv.appendChild(readingDiv);

  // 급수 표시
  const levelDiv = document.createElement("div");
  levelDiv.className = "hanja-level";
  levelDiv.textContent = `급수: ${charObj.level}`;
  levelDiv.style.visibility = "hidden";
  infoDiv.appendChild(levelDiv);
  container.appendChild(infoDiv);

  stageContent.appendChild(container);

  const size = 500;

  // HanziWriter 애니메이션 시도
  try {
    const writer = HanziWriter.create('hanzi-character', charObj.char, {
      width: size,
      height: size,
      strokeColor: '#2C3E50',
      showOutline: true
    });
    const svg = hanziDiv.querySelector("svg");
    if (svg) svg.setAttribute("viewBox", `0 0 ${size} ${size}`);

    writer.animateCharacter().then(() => {
      readingDiv.style.visibility = "visible";
      levelDiv.style.visibility = "visible";
      showArrows();
      animationDone = true;
    }).catch(() => {
      // 실패 시 텍스트로 표시
      hanziDiv.textContent = charObj.char;
      hanziDiv.classList.add("hanja-fallback");

      // 4초 후에 음훈, 급수, 화살표 표시
      setTimeout(() => {
        readingDiv.style.visibility = "visible";
        levelDiv.style.visibility = "visible";
        showArrows();
        animationDone = true;
      }, 4000);
    });
  } catch (e) {
    hanziDiv.textContent = charObj.char;
    hanziDiv.classList.add("hanja-fallback");
  
    setTimeout(() => {
      readingDiv.style.visibility = "visible";
      levelDiv.style.visibility = "visible";
      showArrows();
      animationDone = true;
    }, 4000);
  }
}

// 2단계: 한자 → 음훈 퀴즈
function showStage2(charObj, allData) {
  const stageContent = document.getElementById("stage-content");
  stageContent.innerHTML = "";

  if (!charObj) return;

  updateProgress();
  hideArrows();
  document.querySelector(".stage4-controls").classList.add("hidden");

  const container = document.createElement("div");
  container.className = "stage2-container";

  // 문제: 한자 표시
  const hanjaDiv = document.createElement("div");
  hanjaDiv.className = "stage2-hanja hanja-font";
  hanjaDiv.textContent = charObj.char;
  container.appendChild(hanjaDiv);

  // 보기 영역
  const optionsContainer = document.createElement("div");
  optionsContainer.className = "stage2-options";

  const correctReadings = charObj.readings;

  // 더미 보기: 다른 글자의 readings
  let dummyOptions = allData
    .filter(item => item.char !== charObj.char)
    .map(item => item.readings.join(", "));

  dummyOptions = dummyOptions.sort(() => Math.random() - 0.5).slice(0, 3);

  const allOptions = [correctReadings.join(", "), ...dummyOptions].sort(() => Math.random() - 0.5);

  allOptions.forEach(opt => {
    const btn = document.createElement("button");
    btn.className = "stage2-option";
    btn.textContent = opt;

    btn.onclick = () => {
      if (opt === correctReadings.join(", ")) {
        btn.classList.add("correct-circle");
        setTimeout(() => {
          if (currentIndex < allData.length - 1) {
            currentIndex++;
            showStage2(allData[currentIndex], allData);
          } else {
            showArrows();
          }
        }, 1500);
      } else {
        btn.classList.add("wrong-square");
      }
    };

    optionsContainer.appendChild(btn);
  });

  container.appendChild(optionsContainer);
  stageContent.appendChild(container);

  setTimeout(() => showArrows(), 500);
}

// 3단계: 음훈 → 한자 퀴즈
function showStage3(charObj, allData) {
  const stageContent = document.getElementById("stage-content");
  stageContent.innerHTML = "";

  if (!charObj) return;

  updateProgress();
  hideArrows();
  document.querySelector(".stage4-controls").classList.add("hidden");

  const container = document.createElement("div");
  container.className = "stage3-container";

  // 문제: 음훈 표시
  const readingDiv = document.createElement("div");
  readingDiv.className = "stage3-reading";
  readingDiv.textContent = charObj.readings.join(", ");
  container.appendChild(readingDiv);

  // 보기 영역
  const optionsContainer = document.createElement("div");
  optionsContainer.className = "stage3-options";

  const correct = charObj.char;

  let dummyOptions = allData
    .filter(item => item.char !== correct)
    .map(item => item.char);

  dummyOptions = dummyOptions.sort(() => Math.random() - 0.5).slice(0, 3);

  const allOptions = [correct, ...dummyOptions].sort(() => Math.random() - 0.5);

  allOptions.forEach(opt => {
    const btn = document.createElement("button");
    btn.className = "stage3-option hanja-font";
    btn.textContent = opt;

    btn.onclick = () => {
      if (opt === correct) {
        btn.classList.add("correct-circle");
        setTimeout(() => {
          if (currentIndex < allData.length - 1) {
            currentIndex++;
            showStage3(allData[currentIndex], allData);
          } else {
            showArrows();
          }
        }, 1500);
      } else {
        btn.classList.add("wrong-square");
      }
    };

    optionsContainer.appendChild(btn);
  });

  container.appendChild(optionsContainer);
  stageContent.appendChild(container);

  setTimeout(() => showArrows(), 500);
}

// 4단계: 암기카드
function showStage4(allData) {
  const stageContent = document.getElementById("stage-content");
  stageContent.innerHTML = "";

  updateProgress();
  document.getElementById("progress").hidden = true;
  hideArrows();

  const controls = document.querySelector(".stage4-controls");
  controls.classList.remove("hidden");

  const shuffleBtn = document.getElementById("shuffle-btn");
  const toggleBtn = document.getElementById("toggle-btn");
  const container = document.createElement("div");
  container.className = "stage4-container";
  stageContent.appendChild(container);

  let showReading = false;

  function renderCards(data, target, showReading = false) {
    target.innerHTML = "";
    data.forEach(item => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "stage4-card hanja-font " + (showReading ? "reading-card" : "hanja-card");
      card.textContent = showReading ? item.readings.join(", ") : item.char;

      // 여러 음훈을 줄바꿈으로 표시
      card.innerHTML = showReading 
        ? item.readings.map(r => r.trim()).join("<br>")
        : item.char;

      card.onclick = () => {
        if (card.classList.contains("hanja-card")) {
          card.innerHTML = item.readings.map(r => r.trim()).join("<br>");
          card.classList.remove("hanja-card");
          card.classList.add("reading-card");
        } else {
          card.textContent = item.char;
          card.classList.remove("reading-card");
          card.classList.add("hanja-card");
        }
      };

      target.appendChild(card);
    });
  }

  shuffleBtn.onclick = () => {
    allData.sort(() => Math.random() - 0.5);
    renderCards(allData, container, showReading);
  };

  toggleBtn.onclick = () => {
    showReading = !showReading;
    renderCards(allData, container, showReading);
  };

  renderCards(allData, container, showReading);
}

// 5단계: 최근 10회차 누적카드
function showStage5(allData) {
  const stageContent = document.getElementById("stage-content");
  stageContent.innerHTML = "";
  const progress = document.getElementById("progress");
  if (progress) progress.hidden = true;
  hideArrows();
  document.querySelector(".stage4-controls").classList.add("hidden");

  const cardsPerPage = 20;
  let page = 0;
  let showAllReadings = false;
  const totalPages = Math.max(1, Math.ceil(allData.length / cardsPerPage));

  const container = document.createElement("div");
  container.className = "stage5-container";

  const toolbar = document.createElement("div");
  toolbar.className = "stage5-toolbar";

  const pageStatus = document.createElement("span");
  pageStatus.className = "stage5-page-status";

  const toolbarButtons = document.createElement("div");
  toolbarButtons.className = "stage5-toolbar-buttons";

  const shuffleButton = document.createElement("button");
  shuffleButton.type = "button";
  shuffleButton.className = "stage5-action";
  shuffleButton.textContent = "↻ 순서 섞기";

  const toggleButton = document.createElement("button");
  toggleButton.type = "button";
  toggleButton.className = "stage5-action";
  toggleButton.textContent = "한자 ↔ 음훈";

  toolbarButtons.append(shuffleButton, toggleButton);
  toolbar.append(pageStatus, toolbarButtons);

  const cardGrid = document.createElement("div");
  cardGrid.className = "stage5-grid";

  const pager = document.createElement("div");
  pager.className = "stage5-pager";

  const previousButton = document.createElement("button");
  previousButton.type = "button";
  previousButton.className = "stage5-page-button";
  previousButton.textContent = "← 이전 20자";

  const nextButton = document.createElement("button");
  nextButton.type = "button";
  nextButton.className = "stage5-page-button";
  nextButton.textContent = "다음 20자 →";

  pager.append(previousButton, nextButton);
  container.append(toolbar, cardGrid, pager);
  stageContent.appendChild(container);

  function renderPage() {
    const start = page * cardsPerPage;
    const pageData = allData.slice(start, start + cardsPerPage);
    cardGrid.innerHTML = "";

    pageData.forEach(item => {
      const card = document.createElement("button");
      let showingReading = showAllReadings;
      card.type = "button";
      card.className = "stage5-card";
      card.setAttribute("aria-label", `${item.char} 카드 뒤집기`);

      const renderCard = () => {
        card.className = showingReading
          ? "stage5-card reading-card"
          : "stage5-card hanja-font";
        card.innerHTML = showingReading
          ? item.readings.map(reading => reading.trim()).join("<br>")
          : item.char;
      };

      card.onclick = () => {
        showingReading = !showingReading;
        renderCard();
      };

      renderCard();
      cardGrid.appendChild(card);
    });

    pageStatus.textContent = `${page + 1} / ${totalPages} 페이지 · ${start + 1}~${Math.min(start + cardsPerPage, allData.length)}번`;
    previousButton.disabled = page === 0;
    nextButton.disabled = page >= totalPages - 1;
  }

  previousButton.onclick = () => {
    if (page > 0) {
      page--;
      renderPage();
    }
  };

  nextButton.onclick = () => {
    if (page < totalPages - 1) {
      page++;
      renderPage();
    }
  };

  shuffleButton.onclick = () => {
    for (let i = allData.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [allData[i], allData[j]] = [allData[j], allData[i]];
    }
    page = 0;
    renderPage();
  };

  toggleButton.onclick = () => {
    showAllReadings = !showAllReadings;
    renderPage();
  };

  renderPage();
}

// F5 키 이벤트 → auto Mode일 때만 자동 진행
document.addEventListener("keydown", (e) => {
  if (mode === "auto" && (e.key === "F5" || e.code === "F5")) {
    e.preventDefault();
    console.log("한자 Auto Mode 시작!");
    startAutoMode();
  }
});

// ----------------------
// Auto Mode 자동 진행
// ----------------------
async function startAutoMode() {
  await runAutoStage(1); // 1단계
  await runAutoStage(2); // 2단계
  await runAutoStage(3); // 3단계
  await runAutoStage(4); // 4단계
}

// 버튼에 포커스 효과 주고 클릭하는 헬퍼 함수
async function focusAndClickButton(stageText) {
  const buttons = document.querySelectorAll(".menu button");
  const targetButton = Array.from(buttons).find(btn => btn.textContent.includes(stageText));

  if (targetButton) {
    targetButton.classList.add("hovered"); // 포커스 효과 적용
    await delay(2000);                     // 잠시 보여줌
    targetButton.click();                  // 클릭 실행
    targetButton.classList.remove("hovered"); // 클릭 후 제거
  }
}

async function hoverAndClickNextArrow() {
  const nextArrow = document.getElementById("nextArrow");
  if (nextArrow) {
    // hover 효과 적용
    nextArrow.classList.add("hovered");
    await delay(800); // 0.8초 정도 보여줌

    // 클릭 실행
    nextArrow.click();

    // hover 효과 제거
    nextArrow.classList.remove("hovered");
  }
}

async function hoverAndClickHome() {
  const homeIcon = document.getElementById("home-icon");
  if (!homeIcon) {
    console.warn("home-icon 요소를 찾을 수 없습니다.");
    return;
  }
  console.warn("home-icon 요소를 찾았습니다.");
  homeIcon.classList.add("hovered"); // hover 효과 강제 적용
  await delay(800);                  // 잠시 보여줌
  homeIcon.click();                  // 클릭 실행
  homeIcon.classList.remove("hovered"); // 클릭 후 제거
}

async function runAutoStage(stageNumber) {
  await delay(2000);

  switch (stageNumber) {
    case 1:
      await focusAndClickButton("1단계");

      for (let i = 0; i < hanjaData.length; i++) {
        // 매 글자 시작할 때 flag 초기화
        animationDone = false;
        showStage1(hanjaData[i]);

        // 애니메이션 완료 대기
        while (!animationDone) {
          await delay(300);
        }

        // 완료 후 2초 대기 → 화살표 클릭
        await delay(2000);
        await hoverAndClickNextArrow();
      }

      // 모든 글자 끝나면 홈으로 이동
      await delay(2000);
      hoverAndClickHome();
      break;

    case 2:
      await focusAndClickButton("2단계");

      for (let i = 0; i < hanjaData.length; i++) {
        // 정답 텍스트
        const correctText = hanjaData[i].readings.join(", ");

        // 3초 대기 후 정답 버튼 클릭
        await delay(3000);

        const stageContent = document.getElementById("stage-content");
        const correctBtn = Array.from(stageContent.querySelectorAll(".stage2-option"))
          .find(btn => btn.textContent === correctText);

        if (correctBtn) {
          correctBtn.click();
          await delay(2000); // 정답 처리 애니메이션 대기
        }
      }

      // 모든 글자 끝나면 홈으로 이동
      await delay(2000);
      hoverAndClickHome();
      break;

    case 3:
      await focusAndClickButton("3단계");

      for (let i = 0; i < hanjaData.length; i++) {
        // 정답 한자
        const correctChar = hanjaData[i].char;

        // 3초 대기 후 정답 버튼 클릭
        await delay(3000);

        const stageContent = document.getElementById("stage-content");
        const correctBtn = Array.from(stageContent.querySelectorAll(".stage3-option"))
          .find(btn => btn.textContent === correctChar);

        if (correctBtn) {
          correctBtn.click();
          await delay(2000); // 정답 처리 애니메이션 대기
        }
      }

      // 모든 글자 끝나면 홈으로 이동
      await delay(2000);
      hoverAndClickHome();
      break;

    case 4:
      await focusAndClickButton("4단계");

      // 2사이클 반복
      for (let cycle = 0; cycle < 2; cycle++) {
        for (let i = 0; i < hanjaData.length; i++) {
          // 현재 카드 목록 가져오기
          const stageContent = document.getElementById("stage-content");
          const cards = stageContent.querySelectorAll(".stage4-card");

          if (cards[i]) {
            await delay(3000); // 3초 대기
            cards[i].click();  // 카드 클릭 (한자 ↔ 음훈 토글)
          }
        }
      }

      // 모든 카드 끝나면 홈으로 이동
      await delay(2000);
      hoverAndClickHome();
      break;
  }
}

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}