// 카메라 스펙 비교 앱 - 검색 기반

const MAX_CAMERAS = 5;
let cameras = [];
let cameraIdCounter = 0;


// DOM 요소
const searchInput = document.getElementById('camera-search');
const searchBtn = document.getElementById('search-btn');
const searchSuggestions = document.getElementById('search-suggestions');
const slotsContainer = document.getElementById('slots-container');
const slotCount = document.getElementById('slot-count');
const comparisonTable = document.getElementById('comparison-table');
const comparisonSection = document.getElementById('comparison-section');
const loadingOverlay = document.getElementById('loading-overlay');
const loadSamplesBtn = document.getElementById('load-samples');
const clearAllBtn = document.getElementById('clear-all');
const sortSelect = document.getElementById('sort-select');

// 타입 라벨 매핑
const typeLabels = {
    'mirrorless': '미러리스',
    'dslr': 'DSLR',
    'compact': '컴팩트',
    'smartphone': '스마트폰',
    'action': '액션캠',
    'drone': '드론',
    'cinema': '시네마',
    'film-slr': '필름 SLR',
    'film-medium': '중형 필름',
    'film-rangefinder': '레인지파인더',
    'film-compact': '필름 컴팩트',
    'film-tlr': 'TLR',
    'film-panoramic': '파노라믹 필름',
    'instant': '인스턴트',
    'instant-hybrid': '하이브리드 인스턴트'
};

// 센서 크기 라벨 매핑
const sensorLabels = {
    'full-frame': '풀프레임',
    'aps-c': 'APS-C',
    'micro43': '마이크로 4/3',
    '1inch': '1인치',
    '1/1.3inch': '1/1.3인치',
    '1/1.31inch': '1/1.31인치',
    '1/1.9inch': '1/1.9인치',
    '1/2.3inch': '1/2.3인치',
    'medium': '중형',
    '35mm': '35mm 필름',
    '6x6': '6x6 중형',
    '6x7': '6x7 중형',
    '6x4.5': '6x4.5 중형',
    '6x9': '6x9 중형',
    '24x65': '파노라믹 (24x65mm)',
    'instax-mini': '인스탁스 미니',
    'instax-wide': '인스탁스 와이드',
    'polaroid-i-type': '폴라로이드 i-Type'
};

// 손떨림 보정 라벨 매핑
const stabilizationLabels = {
    'ibis': 'IBIS',
    'ois': 'OIS',
    'both': 'IBIS + OIS',
    'eis': 'EIS',
    'none': '없음'
};

// 센서 크기 순서 (비교용)
const sensorRank = {
    '6x9': 12,
    '6x7': 11,
    '6x6': 10,
    '6x4.5': 9,
    '24x65': 9,
    'medium': 8,
    'full-frame': 7,
    '35mm': 7,
    'aps-c': 6,
    'micro43': 5,
    '1inch': 4,
    '1/1.3inch': 3,
    '1/1.31inch': 3,
    '1/1.9inch': 2,
    '1/2.3inch': 1,
    'instax-mini': 1,
    'instax-wide': 2,
    'polaroid-i-type': 2
};

// 비디오 해상도 순서 (비교용)
const videoRank = {
    '8K': 6,
    '6K': 5,
    '5.7K': 4.7,
    '5.3K': 4.5,
    '5.1K': 4.3,
    '4K': 4,
    '1080p': 2,
    '720p': 1,
    'none': 0
};

// 인기 카메라 샘플
const popularCameras = [
    'Sony A7 IV',
    'Canon R6 Mark II',
    'Nikon Z8',
    'Fujifilm X-T5',
    'iPhone 15 Pro Max'
];

// ========== 검색 기능 ==========

// 검색 입력 이벤트
searchInput.addEventListener('input', (e) => {
    const query = e.target.value.trim();
    if (query.length >= 2) {
        showSuggestions(query);
    } else {
        hideSuggestions();
    }
});

// Enter 키로 검색
searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
        e.preventDefault();
        performSearch();
    }
});

// 검색 버튼 클릭
searchBtn.addEventListener('click', performSearch);

// 자동완성 표시
function showSuggestions(query) {
    const suggestions = getSuggestions(query);
    if (suggestions.length === 0) {
        hideSuggestions();
        return;
    }

    searchSuggestions.innerHTML = suggestions.map((name) => {
        // 데이터베이스에서 카메라 정보 가져오기
        const cameraData = searchCameraDatabase(name);
        const brand = cameraData ? cameraData.brand : '';
        const type = cameraData ? (typeLabels[cameraData.type] || cameraData.type) : '';
        const price = cameraData && cameraData.price ? `${cameraData.price}만원` : '';

        return `<div class="suggestion-item" data-name="${name}">
            <div class="suggestion-details">
                <span class="suggestion-name">${name}</span>
                <span class="suggestion-meta">
                    <span class="suggestion-brand">${brand}</span>
                    ${price ? `<span class="suggestion-price">${price}</span>` : ''}
                </span>
            </div>
            <div class="suggestion-info">
                ${type ? `<span class="suggestion-type">${type}</span>` : ''}
            </div>
        </div>`;
    }).join('');
    searchSuggestions.classList.add('active');

    // 제안 클릭 이벤트
    searchSuggestions.querySelectorAll('.suggestion-item').forEach(item => {
        item.addEventListener('click', () => {
            searchInput.value = item.dataset.name;
            hideSuggestions();
            performSearch();
        });
    });
}

function hideSuggestions() {
    searchSuggestions.classList.remove('active');
    searchSuggestions.innerHTML = '';
}

// 검색 수행
function performSearch() {
    const query = searchInput.value.trim();
    if (!query) {
        showToast('카메라 이름을 입력하세요', 'error');
        return;
    }

    if (cameras.length >= MAX_CAMERAS) {
        showToast(`최대 ${MAX_CAMERAS}개까지만 비교할 수 있습니다`, 'error');
        return;
    }

    // 중복 체크
    const isDuplicate = cameras.some(cam =>
        cam.name.toLowerCase() === query.toLowerCase()
    );
    if (isDuplicate) {
        showToast('이미 추가된 카메라입니다', 'error');
        return;
    }

    hideSuggestions();

    // 데이터베이스에서 검색
    const cameraData = searchCameraDatabase(query);

    if (cameraData) {
        addCamera(cameraData);
        searchInput.value = '';
        showToast(`${cameraData.name} 추가됨`, 'success');
    } else {
        showToast(`"${query}"를 찾을 수 없습니다. 다른 이름으로 검색해보세요.`, 'error');
    }
}

// 카메라 추가
function addCamera(cameraData) {
    const camera = {
        ...cameraData,
        id: ++cameraIdCounter
    };
    cameras.push(camera);
    updateUI();
    saveCameras();
}

// 카메라 제거
function removeCamera(id) {
    cameras = cameras.filter(c => c.id !== id);
    updateUI();
    saveCameras();
}

// UI 전체 업데이트
function updateUI() {
    updateSlots();
    renderTable();
}

// ========== 슬롯 UI ==========

function updateSlots() {
    slotCount.textContent = `(${cameras.length}/${MAX_CAMERAS})`;

    // 정렬된 카메라 목록 가져오기
    const sortedCameras = getSortedCameras();

    const slots = slotsContainer.children;
    for (let i = 0; i < MAX_CAMERAS; i++) {
        const slot = slots[i];
        const camera = sortedCameras[i];

        if (camera) {
            const priceText = camera.price ? `${camera.price}만원` : '가격 미정';
            slot.className = 'filled-slot';
            slot.innerHTML = `
                <span class="slot-number">${i + 1}</span>
                <span class="slot-camera-name">${camera.name}</span>
                <span class="slot-camera-brand">${camera.brand}</span>
                <span class="slot-camera-price">${priceText}</span>
                <button class="slot-remove" onclick="removeCamera(${camera.id})">×</button>
            `;
        } else {
            slot.className = 'empty-slot';
            slot.innerHTML = `
                <span class="slot-number">${i + 1}</span>
                <span class="slot-text">카메라를 검색하세요</span>
            `;
        }
    }
}

// 정렬된 카메라 목록 반환
function getSortedCameras() {
    const sortType = sortSelect.value;
    const sorted = [...cameras];

    switch (sortType) {
        case 'price-asc':
            sorted.sort((a, b) => (a.price || Infinity) - (b.price || Infinity));
            break;
        case 'price-desc':
            sorted.sort((a, b) => (b.price || 0) - (a.price || 0));
            break;
        case 'name':
            sorted.sort((a, b) => a.name.localeCompare(b.name));
            break;
        case 'added':
        default:
            // 기본 순서 유지 (추가된 순서)
            break;
    }

    return sorted;
}

// ========== 비교 테이블 ==========

// 스펙별 최고/최저값 계산
function calculateBestValues() {
    const best = {
        megapixels: { max: 0 },
        isoMax: { max: 0 },
        isoMin: { min: Infinity },
        fps: { max: 0 },
        afPoints: { max: 0 },
        weight: { min: Infinity },
        price: { min: Infinity },
        sensor: { max: 0 },
        video: { max: 0 }
    };

    cameras.forEach(cam => {
        if (cam.megapixels) best.megapixels.max = Math.max(best.megapixels.max, cam.megapixels);
        if (cam.isoMax) best.isoMax.max = Math.max(best.isoMax.max, cam.isoMax);
        if (cam.isoMin) best.isoMin.min = Math.min(best.isoMin.min, cam.isoMin);
        if (cam.fps) best.fps.max = Math.max(best.fps.max, cam.fps);
        if (cam.afPoints) best.afPoints.max = Math.max(best.afPoints.max, cam.afPoints);
        if (cam.weight) best.weight.min = Math.min(best.weight.min, cam.weight);
        if (cam.price) best.price.min = Math.min(best.price.min, cam.price);
        if (cam.sensor && sensorRank[cam.sensor]) best.sensor.max = Math.max(best.sensor.max, sensorRank[cam.sensor]);
        if (cam.videoResolution && videoRank[cam.videoResolution]) best.video.max = Math.max(best.video.max, videoRank[cam.videoResolution]);
    });

    return best;
}

// 하이라이트 클래스 결정
function getHighlightClass(value, bestValue, isLowerBetter = false) {
    if (value === null || value === undefined || !bestValue) return '';

    if (isLowerBetter) {
        if (value === bestValue) return 'highlight-best';
        if (value <= bestValue * 1.15) return 'highlight-good';
    } else {
        if (value === bestValue) return 'highlight-best';
        if (value >= bestValue * 0.85) return 'highlight-good';
    }
    return '';
}

// 테이블 렌더링
function renderTable() {
    const bestValues = calculateBestValues();
    const sortedCameras = getSortedCameras();

    // 테이블 상태 업데이트
    if (cameras.length > 0) {
        comparisonSection.classList.add('has-cameras');
    } else {
        comparisonSection.classList.remove('has-cameras');
    }

    // 헤더 행 업데이트
    const headerRow = comparisonTable.querySelector('thead tr');
    headerRow.innerHTML = '<th class="spec-header">스펙</th>';

    sortedCameras.forEach(camera => {
        const th = document.createElement('th');
        th.className = 'camera-header camera-column';
        th.innerHTML = `
            <div class="camera-name">${camera.name}</div>
            <span class="camera-type-badge">${typeLabels[camera.type] || camera.type}</span>
            <button class="remove-camera" onclick="removeCamera(${camera.id})" title="삭제">×</button>
        `;
        headerRow.appendChild(th);
    });

    // 각 스펙 행 업데이트
    const specRows = {
        'brand': (cam) => cam.brand,
        'type': (cam) => typeLabels[cam.type] || cam.type,
        'sensor': (cam) => {
            const rank = sensorRank[cam.sensor] || 0;
            const highlight = getHighlightClass(rank, bestValues.sensor.max);
            return { value: sensorLabels[cam.sensor] || cam.sensor || '-', highlight };
        },
        'megapixels': (cam) => {
            const highlight = getHighlightClass(cam.megapixels, bestValues.megapixels.max);
            return { value: cam.megapixels ? `${cam.megapixels} MP` : '-', highlight };
        },
        'iso': (cam) => {
            if (!cam.isoMin && !cam.isoMax) return '-';
            const minHighlight = getHighlightClass(cam.isoMin, bestValues.isoMin.min, true);
            const maxHighlight = getHighlightClass(cam.isoMax, bestValues.isoMax.max);
            const highlight = minHighlight || maxHighlight;
            return {
                value: `${cam.isoMin || '?'} - ${cam.isoMax?.toLocaleString() || '?'}`,
                highlight
            };
        },
        'video': (cam) => {
            const rank = videoRank[cam.videoResolution] || 0;
            const highlight = getHighlightClass(rank, bestValues.video.max);
            return { value: cam.videoResolution || '-', highlight };
        },
        'fps': (cam) => {
            const highlight = getHighlightClass(cam.fps, bestValues.fps.max);
            return { value: cam.fps ? `${cam.fps} fps` : '-', highlight };
        },
        'stabilization': (cam) => stabilizationLabels[cam.stabilization] || cam.stabilization || '-',
        'af-points': (cam) => {
            const highlight = getHighlightClass(cam.afPoints, bestValues.afPoints.max);
            return { value: cam.afPoints ? `${cam.afPoints.toLocaleString()}개` : '-', highlight };
        },
        'weight': (cam) => {
            const highlight = getHighlightClass(cam.weight, bestValues.weight.min, true);
            return { value: cam.weight ? `${cam.weight}g` : '-', highlight };
        },
        'price': (cam) => {
            const highlight = getHighlightClass(cam.price, bestValues.price.min, true);
            return { value: cam.price ? `${cam.price}만원` : '-', highlight };
        },
        'release-year': (cam) => cam.releaseYear || '-'
    };

    Object.entries(specRows).forEach(([spec, getValue]) => {
        const row = comparisonTable.querySelector(`tr[data-spec="${spec}"]`);
        if (!row) return;

        // 기존 데이터 셀 제거 (첫 번째 셀 제외)
        while (row.cells.length > 1) {
            row.deleteCell(1);
        }

        // 새 데이터 셀 추가
        sortedCameras.forEach(camera => {
            const td = document.createElement('td');
            td.className = 'camera-column';

            const result = getValue(camera);
            if (typeof result === 'object' && result !== null) {
                td.textContent = result.value;
                if (result.highlight) {
                    td.classList.add(result.highlight);
                }
            } else {
                td.textContent = result;
            }

            row.appendChild(td);
        });
    });
}

// 정렬 변경 이벤트
sortSelect.addEventListener('change', () => {
    updateUI();
});

// ========== 샘플 데이터 ==========

loadSamplesBtn.addEventListener('click', () => {
    if (cameras.length >= MAX_CAMERAS) {
        showToast(`최대 ${MAX_CAMERAS}개까지만 비교할 수 있습니다`, 'error');
        return;
    }

    const remaining = MAX_CAMERAS - cameras.length;
    let added = 0;

    for (const name of popularCameras) {
        if (added >= remaining) break;

        const isDuplicate = cameras.some(cam =>
            cam.name.toLowerCase() === name.toLowerCase()
        );
        if (isDuplicate) continue;

        const cameraData = searchCameraDatabase(name);
        if (cameraData) {
            cameras.push({
                ...cameraData,
                id: ++cameraIdCounter
            });
            added++;
        }
    }

    if (added > 0) {
        updateUI();
        saveCameras();
        showToast(`${added}개 카메라 추가됨`, 'success');
    } else {
        showToast('추가할 수 있는 카메라가 없습니다', 'error');
    }
});

// 전체 삭제
clearAllBtn.addEventListener('click', () => {
    if (cameras.length === 0) return;
    if (confirm('모든 카메라를 삭제하시겠습니까?')) {
        cameras = [];
        updateUI();
        saveCameras();
        showToast('모든 카메라가 삭제되었습니다');
    }
});

// ========== 유틸리티 ==========

// 토스트 알림
function showToast(message, type = '') {
    // 기존 토스트 제거
    const existingToast = document.querySelector('.toast');
    if (existingToast) {
        existingToast.remove();
    }

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    document.body.appendChild(toast);

    setTimeout(() => {
        toast.remove();
    }, 3000);
}

// 로컬 스토리지 저장
function saveCameras() {
    localStorage.setItem('cameras_v2', JSON.stringify(cameras));
    localStorage.setItem('cameraIdCounter_v2', cameraIdCounter.toString());
}

// 로컬 스토리지에서 불러오기
function loadCameras() {
    const saved = localStorage.getItem('cameras_v2');
    const savedCounter = localStorage.getItem('cameraIdCounter_v2');

    if (saved) {
        cameras = JSON.parse(saved);
        // 최대 5개로 제한
        cameras = cameras.slice(0, MAX_CAMERAS);
    }
    if (savedCounter) {
        cameraIdCounter = parseInt(savedCounter);
    }

    updateUI();
}

// 문서 클릭 시 제안 숨기기
document.addEventListener('click', (e) => {
    if (!e.target.closest('.search-container')) {
        hideSuggestions();
    }
});

// 전역 함수로 노출
window.removeCamera = removeCamera;

// ========== 탭 네비게이션 ==========

const tabBtns = document.querySelectorAll('.tab-btn');

tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        const tab = btn.dataset.tab;

        // 버튼 활성화
        tabBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');

        // 탭 컨텐츠 전환
        document.querySelectorAll('.tab-content').forEach(content => {
            content.classList.remove('active');
        });

        if (tab === 'camera') {
            document.getElementById('camera-tab').classList.add('active');
            document.getElementById('comparison-section').classList.add('active');
            document.getElementById('camera-legend').classList.add('active');
        } else {
            document.getElementById('lens-tab').classList.add('active');
            document.getElementById('lens-comparison-section').classList.add('active');
            document.getElementById('lens-legend').classList.add('active');
        }
    });
});

// ========== 렌즈 기능 ==========

const MAX_LENSES = 5;
let lenses = [];
let lensIdCounter = 0;

// 렌즈 DOM 요소
const lensSearchInput = document.getElementById('lens-search');
const lensSearchBtn = document.getElementById('lens-search-btn');
const lensSuggestions = document.getElementById('lens-suggestions');
const lensSlotsContainer = document.getElementById('lens-slots-container');
const lensSlotCount = document.getElementById('lens-slot-count');
const lensComparisonTable = document.getElementById('lens-comparison-table');
const lensComparisonSection = document.getElementById('lens-comparison-section');
const loadLensSamplesBtn = document.getElementById('load-lens-samples');
const clearAllLensesBtn = document.getElementById('clear-all-lenses');
const lensSortSelect = document.getElementById('lens-sort-select');

// 렌즈 타입 라벨
const lensTypeLabels = {
    'zoom': '줌',
    'prime': '단렌즈',
    'macro': '매크로',
    'tilt-shift': '틸트시프트',
    'fisheye': '어안'
};

// 인기 렌즈 샘플
const popularLenses = [
    'Sony FE 24-70mm f/2.8 GM II',
    'Canon RF 50mm f/1.2L USM',
    'Sigma 35mm f/1.4 DG DN Art',
    'Tamron 28-75mm f/2.8 Di III VXD G2',
    'Nikon Z 50mm f/1.8 S'
];

// 렌즈 검색 입력 이벤트
lensSearchInput.addEventListener('input', (e) => {
    const query = e.target.value.trim();
    if (query.length >= 2) {
        showLensSuggestions(query);
    } else {
        hideLensSuggestions();
    }
});

// Enter 키로 렌즈 검색
lensSearchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
        e.preventDefault();
        performLensSearch();
    }
});

// 렌즈 검색 버튼 클릭
lensSearchBtn.addEventListener('click', performLensSearch);

// 렌즈 자동완성 표시
function showLensSuggestions(query) {
    const suggestions = getLensSuggestions(query);
    if (suggestions.length === 0) {
        hideLensSuggestions();
        return;
    }

    lensSuggestions.innerHTML = suggestions.map((name) => {
        const lensData = searchLensDatabase(name);
        const brand = lensData ? lensData.brand : '';
        const type = lensData ? (lensTypeLabels[lensData.type] || lensData.type) : '';
        const price = lensData && lensData.price ? `${lensData.price}만원` : '';

        return `<div class="suggestion-item" data-name="${name}">
            <div class="suggestion-details">
                <span class="suggestion-name">${name}</span>
                <span class="suggestion-meta">
                    <span class="suggestion-brand">${brand}</span>
                    ${price ? `<span class="suggestion-price">${price}</span>` : ''}
                </span>
            </div>
            <div class="suggestion-info">
                ${type ? `<span class="suggestion-type">${type}</span>` : ''}
            </div>
        </div>`;
    }).join('');
    lensSuggestions.classList.add('active');

    // 제안 클릭 이벤트
    lensSuggestions.querySelectorAll('.suggestion-item').forEach(item => {
        item.addEventListener('click', () => {
            lensSearchInput.value = item.dataset.name;
            hideLensSuggestions();
            performLensSearch();
        });
    });
}

function hideLensSuggestions() {
    lensSuggestions.classList.remove('active');
    lensSuggestions.innerHTML = '';
}

// 렌즈 검색 수행
function performLensSearch() {
    const query = lensSearchInput.value.trim();
    if (!query) {
        showToast('렌즈 이름을 입력하세요', 'error');
        return;
    }

    if (lenses.length >= MAX_LENSES) {
        showToast(`최대 ${MAX_LENSES}개까지만 비교할 수 있습니다`, 'error');
        return;
    }

    // 중복 체크
    const isDuplicate = lenses.some(lens =>
        lens.name.toLowerCase() === query.toLowerCase()
    );
    if (isDuplicate) {
        showToast('이미 추가된 렌즈입니다', 'error');
        return;
    }

    hideLensSuggestions();

    // 데이터베이스에서 검색
    const lensData = searchLensDatabase(query);

    if (lensData) {
        addLens(lensData);
        lensSearchInput.value = '';
        showToast(`${lensData.name} 추가됨`, 'success');
    } else {
        showToast(`"${query}"를 찾을 수 없습니다. 다른 이름으로 검색해보세요.`, 'error');
    }
}

// 렌즈 추가
function addLens(lensData) {
    const lens = {
        ...lensData,
        id: ++lensIdCounter
    };
    lenses.push(lens);
    updateLensUI();
    saveLenses();
}

// 렌즈 제거
function removeLens(id) {
    lenses = lenses.filter(l => l.id !== id);
    updateLensUI();
    saveLenses();
}

// 렌즈 UI 전체 업데이트
function updateLensUI() {
    updateLensSlots();
    renderLensTable();
}

// 렌즈 슬롯 업데이트
function updateLensSlots() {
    lensSlotCount.textContent = `(${lenses.length}/${MAX_LENSES})`;

    const sortedLenses = getSortedLenses();

    const slots = lensSlotsContainer.children;
    for (let i = 0; i < MAX_LENSES; i++) {
        const slot = slots[i];
        const lens = sortedLenses[i];

        if (lens) {
            const priceText = lens.price ? `${lens.price}만원` : '가격 미정';
            slot.className = 'filled-slot';
            slot.innerHTML = `
                <span class="slot-number">${i + 1}</span>
                <span class="slot-camera-name">${lens.name}</span>
                <span class="slot-camera-brand">${lens.brand}</span>
                <span class="slot-camera-price">${priceText}</span>
                <button class="slot-remove" onclick="removeLens(${lens.id})">×</button>
            `;
        } else {
            slot.className = 'empty-slot';
            slot.innerHTML = `
                <span class="slot-number">${i + 1}</span>
                <span class="slot-text">렌즈를 검색하세요</span>
            `;
        }
    }
}

// 정렬된 렌즈 목록 반환
function getSortedLenses() {
    const sortType = lensSortSelect.value;
    const sorted = [...lenses];

    switch (sortType) {
        case 'price-asc':
            sorted.sort((a, b) => (a.price || Infinity) - (b.price || Infinity));
            break;
        case 'price-desc':
            sorted.sort((a, b) => (b.price || 0) - (a.price || 0));
            break;
        case 'name':
            sorted.sort((a, b) => a.name.localeCompare(b.name));
            break;
        case 'weight-asc':
            sorted.sort((a, b) => (a.weight || Infinity) - (b.weight || Infinity));
            break;
        case 'added':
        default:
            break;
    }

    return sorted;
}

// 렌즈 스펙별 최고값 계산
function calculateLensBestValues() {
    const best = {
        weight: { min: Infinity },
        price: { min: Infinity },
        filterSize: { min: Infinity },
        aperture: { min: Infinity }
    };

    lenses.forEach(lens => {
        if (lens.weight) best.weight.min = Math.min(best.weight.min, lens.weight);
        if (lens.price) best.price.min = Math.min(best.price.min, lens.price);
        if (lens.filterSize) best.filterSize.min = Math.min(best.filterSize.min, lens.filterSize);

        // 조리개 숫자 추출 (f/1.4 -> 1.4)
        if (lens.aperture) {
            const apertureNum = parseFloat(lens.aperture.replace('f/', ''));
            if (!isNaN(apertureNum)) {
                best.aperture.min = Math.min(best.aperture.min, apertureNum);
            }
        }
    });

    return best;
}

// 렌즈 테이블 렌더링
function renderLensTable() {
    const bestValues = calculateLensBestValues();
    const sortedLenses = getSortedLenses();

    // 테이블 상태 업데이트
    if (lenses.length > 0) {
        lensComparisonSection.classList.add('has-cameras');
    } else {
        lensComparisonSection.classList.remove('has-cameras');
    }

    // 헤더 행 업데이트
    const headerRow = lensComparisonTable.querySelector('thead tr');
    headerRow.innerHTML = '<th class="spec-header">스펙</th>';

    sortedLenses.forEach(lens => {
        const th = document.createElement('th');
        th.className = 'camera-header camera-column';
        th.innerHTML = `
            <div class="camera-name">${lens.name}</div>
            <span class="camera-type-badge">${lensTypeLabels[lens.type] || lens.type}</span>
            <button class="remove-camera" onclick="removeLens(${lens.id})" title="삭제">×</button>
        `;
        headerRow.appendChild(th);
    });

    // 각 스펙 행 업데이트
    const specRows = {
        'brand': (lens) => lens.brand,
        'mount': (lens) => lens.mount || '-',
        'type': (lens) => lensTypeLabels[lens.type] || lens.type,
        'focal-length': (lens) => lens.focalLength || '-',
        'aperture': (lens) => {
            if (!lens.aperture) return '-';
            const apertureNum = parseFloat(lens.aperture.replace('f/', ''));
            const highlight = getHighlightClass(apertureNum, bestValues.aperture.min, true);
            return { value: lens.aperture, highlight };
        },
        'stabilization': (lens) => lens.stabilization ? 'O' : 'X',
        'filter-size': (lens) => {
            if (!lens.filterSize) return '-';
            const highlight = getHighlightClass(lens.filterSize, bestValues.filterSize.min, true);
            return { value: `${lens.filterSize}mm`, highlight };
        },
        'weight': (lens) => {
            const highlight = getHighlightClass(lens.weight, bestValues.weight.min, true);
            return { value: lens.weight ? `${lens.weight}g` : '-', highlight };
        },
        'price': (lens) => {
            const highlight = getHighlightClass(lens.price, bestValues.price.min, true);
            return { value: lens.price ? `${lens.price}만원` : '-', highlight };
        },
        'release-year': (lens) => lens.releaseYear || '-'
    };

    Object.entries(specRows).forEach(([spec, getValue]) => {
        const row = lensComparisonTable.querySelector(`tr[data-spec="${spec}"]`);
        if (!row) return;

        // 기존 데이터 셀 제거
        while (row.cells.length > 1) {
            row.deleteCell(1);
        }

        // 새 데이터 셀 추가
        sortedLenses.forEach(lens => {
            const td = document.createElement('td');
            td.className = 'camera-column';

            const result = getValue(lens);
            if (typeof result === 'object' && result !== null) {
                td.textContent = result.value;
                if (result.highlight) {
                    td.classList.add(result.highlight);
                }
            } else {
                td.textContent = result;
            }

            row.appendChild(td);
        });
    });
}

// 렌즈 정렬 변경 이벤트
lensSortSelect.addEventListener('change', () => {
    updateLensUI();
});

// 렌즈 샘플 로드
loadLensSamplesBtn.addEventListener('click', () => {
    if (lenses.length >= MAX_LENSES) {
        showToast(`최대 ${MAX_LENSES}개까지만 비교할 수 있습니다`, 'error');
        return;
    }

    const remaining = MAX_LENSES - lenses.length;
    let added = 0;

    for (const name of popularLenses) {
        if (added >= remaining) break;

        const isDuplicate = lenses.some(lens =>
            lens.name.toLowerCase() === name.toLowerCase()
        );
        if (isDuplicate) continue;

        const lensData = searchLensDatabase(name);
        if (lensData) {
            lenses.push({
                ...lensData,
                id: ++lensIdCounter
            });
            added++;
        }
    }

    if (added > 0) {
        updateLensUI();
        saveLenses();
        showToast(`${added}개 렌즈 추가됨`, 'success');
    } else {
        showToast('추가할 수 있는 렌즈가 없습니다', 'error');
    }
});

// 렌즈 전체 삭제
clearAllLensesBtn.addEventListener('click', () => {
    if (lenses.length === 0) return;
    if (confirm('모든 렌즈를 삭제하시겠습니까?')) {
        lenses = [];
        updateLensUI();
        saveLenses();
        showToast('모든 렌즈가 삭제되었습니다');
    }
});

// 렌즈 로컬 스토리지 저장
function saveLenses() {
    localStorage.setItem('lenses_v1', JSON.stringify(lenses));
    localStorage.setItem('lensIdCounter_v1', lensIdCounter.toString());
}

// 렌즈 로컬 스토리지에서 불러오기
function loadLenses() {
    const saved = localStorage.getItem('lenses_v1');
    const savedCounter = localStorage.getItem('lensIdCounter_v1');

    if (saved) {
        lenses = JSON.parse(saved);
        lenses = lenses.slice(0, MAX_LENSES);
    }
    if (savedCounter) {
        lensIdCounter = parseInt(savedCounter);
    }

    updateLensUI();
}

// 전역 함수로 노출
window.removeLens = removeLens;

// 초기화
document.addEventListener('DOMContentLoaded', () => {
    loadCameras();
    loadLenses();
});
