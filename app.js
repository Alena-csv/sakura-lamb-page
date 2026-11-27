(() => {
  'use strict';

  const APP_VERSION = '1.0.1';
  const STORAGE_KEY = 'sakura_lamb_blog_state_v1';

  const DEFAULT_PARTS = [
    'Голова',
    'Кудрявая шапочка и чёлка',
    'Ушки (2 шт.)',
    'Тело',
    'Передние лапки (2 шт.)',
    'Задние лапки (2 шт.)',
    'Хвостик',
    'Цветы сакуры и венок',
    'Ошейник с бубенчиком'
  ];

  let memoryState = null;

  function createEmptyState() {
    const counterValues = {};
    DEFAULT_PARTS.forEach((name) => {
      counterValues[name] = 0;
    });
    return {
      materials: {},
      rows: {},
      assembly: {},
      filter: 'all',
      counterPart: DEFAULT_PARTS[0],
      counterValues
    };
  }

  function loadState() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return createEmptyState();
      const parsed = JSON.parse(raw);
      const base = createEmptyState();
      return {
        materials: parsed.materials && typeof parsed.materials === 'object' ? parsed.materials : base.materials,
        rows: parsed.rows && typeof parsed.rows === 'object' ? parsed.rows : base.rows,
        assembly: parsed.assembly && typeof parsed.assembly === 'object' ? parsed.assembly : base.assembly,
        filter: typeof parsed.filter === 'string' ? parsed.filter : 'all',
        counterPart: DEFAULT_PARTS.includes(parsed.counterPart) ? parsed.counterPart : base.counterPart,
        counterValues: Object.assign(
          {},
          base.counterValues,
          parsed.counterValues && typeof parsed.counterValues === 'object' ? parsed.counterValues : {}
        )
      };
    } catch (err) {
      console.warn('[sakura-lamb] localStorage недоступен, используется память текущей вкладки:', err);
      return memoryState || createEmptyState();
    }
  }

  function saveState(state) {
    memoryState = state;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.warn('[sakura-lamb] Не удалось сохранить состояние в localStorage:', err);
    }
  }

  let toastTimer = null;
  function showToast(message) {
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('is-visible');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove('is-visible');
    }, 2200);
  }

  function init() {
    const state = loadState();

    // Показываем номер версии в подвале
    const versionEl = document.getElementById('app-version');
    if (versionEl) {
      versionEl.textContent = `v${APP_VERSION}`;
    }

    const materialInputs = Array.from(document.querySelectorAll('input[data-kind="material"]'));
    const rowInputs = Array.from(document.querySelectorAll('input[data-kind="row"]'));
    const assemblyInputs = Array.from(document.querySelectorAll('input[data-kind="assembly"]'));
    const partBlocks = Array.from(document.querySelectorAll('.part-block[data-part-id]'));
    const partTabs = Array.from(document.querySelectorAll('.part-tab[data-filter]'));

    const materialsCounterEl = document.getElementById('materials-counter');
    const patternProgressTextEl = document.getElementById('pattern-progress-text');
    const patternProgressFillEl = document.getElementById('pattern-progress-fill');
    const headerProgressEl = document.getElementById('header-progress');
    const headerProgressTextEl = document.getElementById('header-progress-text');

    function syncCheckVisual(input, isDone) {
      input.checked = Boolean(isDone);
      const container = input.closest('.check-row, .pattern-row, .assembly-step');
      if (container) {
        container.classList.toggle('is-done', Boolean(isDone));
      }
    }

    function updateProgressUI() {
      // 1. Материалы
      const matDone = materialInputs.filter((el) => Boolean(state.materials[el.dataset.id])).length;
      if (materialsCounterEl) {
        materialsCounterEl.textContent = `Собрано: ${matDone} из ${materialInputs.length}`;
      }

      // 2. По каждой детали схемы
      partBlocks.forEach((block) => {
        const inputs = Array.from(block.querySelectorAll('input[data-kind="row"]'));
        const doneCount = inputs.filter((el) => Boolean(state.rows[el.dataset.id])).length;
        const badge = block.querySelector('.part-badge');
        const toggleBtn = block.querySelector('[data-action="toggle-part"]');
        const isAllDone = inputs.length > 0 && doneCount === inputs.length;

        block.classList.toggle('is-part-done', isAllDone);
        if (badge) {
          badge.textContent = `${doneCount} / ${inputs.length}`;
        }
        if (toggleBtn) {
          toggleBtn.textContent = isAllDone ? 'Снять отметки' : 'Отметить деталь';
        }
      });

      // 3. Общий прогресс вязания и сборки
      const rowsDone = rowInputs.filter((el) => Boolean(state.rows[el.dataset.id])).length;
      const asmDone = assemblyInputs.filter((el) => Boolean(state.assembly[el.dataset.id])).length;
      const totalSteps = rowInputs.length + assemblyInputs.length;
      const doneSteps = rowsDone + asmDone;
      const pct = totalSteps > 0 ? Math.round((doneSteps / totalSteps) * 100) : 0;

      if (patternProgressTextEl) {
        patternProgressTextEl.textContent = `Провязано пунктов схемы: ${rowsDone} из ${rowInputs.length} · Общий прогресс: ${pct}%`;
      }
      if (patternProgressFillEl) {
        patternProgressFillEl.style.width = `${pct}%`;
      }
      if (headerProgressTextEl) {
        headerProgressTextEl.textContent = `${pct}%`;
      }
      if (headerProgressEl) {
        headerProgressEl.classList.toggle('is-complete', pct === 100);
      }
    }

    function applyFilter(filterKey) {
      state.filter = filterKey;
      partTabs.forEach((tab) => {
        const isActive = tab.dataset.filter === filterKey;
        tab.classList.toggle('is-active', isActive);
        tab.setAttribute('aria-selected', isActive ? 'true' : 'false');
      });
      partBlocks.forEach((block) => {
        const show = filterKey === 'all' || block.dataset.partId === filterKey;
        block.classList.toggle('is-hidden', !show);
      });
      saveState(state);
    }

    // Восстановление всех чекбоксов
    materialInputs.forEach((input) => {
      syncCheckVisual(input, state.materials[input.dataset.id]);
      input.addEventListener('change', () => {
        if (input.checked) {
          state.materials[input.dataset.id] = true;
        } else {
          delete state.materials[input.dataset.id];
        }
        syncCheckVisual(input, input.checked);
        saveState(state);
        updateProgressUI();
      });
    });

    rowInputs.forEach((input) => {
      syncCheckVisual(input, state.rows[input.dataset.id]);
      input.addEventListener('change', () => {
        if (input.checked) {
          state.rows[input.dataset.id] = true;
        } else {
          delete state.rows[input.dataset.id];
        }
        syncCheckVisual(input, input.checked);
        saveState(state);
        updateProgressUI();
      });
    });

    assemblyInputs.forEach((input) => {
      syncCheckVisual(input, state.assembly[input.dataset.id]);
      input.addEventListener('change', () => {
        if (input.checked) {
          state.assembly[input.dataset.id] = true;
        } else {
          delete state.assembly[input.dataset.id];
        }
        syncCheckVisual(input, input.checked);
        saveState(state);
        updateProgressUI();
      });
    });

    // Кнопки "Отметить деталь / Снять отметки"
    document.querySelectorAll('[data-action="toggle-part"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const block = btn.closest('.part-block');
        if (!block) return;
        const inputs = Array.from(block.querySelectorAll('input[data-kind="row"]'));
        const allDone = inputs.every((el) => Boolean(state.rows[el.dataset.id]));
        inputs.forEach((el) => {
          if (allDone) {
            delete state.rows[el.dataset.id];
          } else {
            state.rows[el.dataset.id] = true;
          }
          syncCheckVisual(el, !allDone);
        });
        saveState(state);
        updateProgressUI();
      });
    });

    // Вкладки-фильтры по деталям
    partTabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        applyFilter(tab.dataset.filter || 'all');
      });
    });

    // Сброс списка материалов (безопасный двойной клик без window.confirm)
    const resetMaterialsBtn = document.getElementById('reset-materials-btn');
    if (resetMaterialsBtn) {
      let armed = false;
      let armTimer = null;
      resetMaterialsBtn.addEventListener('click', () => {
        if (!armed) {
          armed = true;
          resetMaterialsBtn.textContent = 'Точно сбросить?';
          armTimer = setTimeout(() => {
            armed = false;
            resetMaterialsBtn.textContent = 'Сбросить';
          }, 3000);
          return;
        }
        clearTimeout(armTimer);
        armed = false;
        resetMaterialsBtn.textContent = 'Сбросить';
        state.materials = {};
        materialInputs.forEach((el) => syncCheckVisual(el, false));
        saveState(state);
        updateProgressUI();
        showToast('Список материалов очищен');
      });
    }

    // Сброс прогресса схемы (безопасный двойной клик)
    const resetPatternBtn = document.getElementById('reset-pattern-btn');
    if (resetPatternBtn) {
      let armed = false;
      let armTimer = null;
      resetPatternBtn.addEventListener('click', () => {
        if (!armed) {
          armed = true;
          resetPatternBtn.textContent = 'Нажмите ещё раз для сброса';
          armTimer = setTimeout(() => {
            armed = false;
            resetPatternBtn.textContent = 'Сбросить прогресс';
          }, 3200);
          return;
        }
        clearTimeout(armTimer);
        armed = false;
        resetPatternBtn.textContent = 'Сбросить прогресс';
        state.rows = {};
        state.assembly = {};
        rowInputs.forEach((el) => syncCheckVisual(el, false));
        assemblyInputs.forEach((el) => syncCheckVisual(el, false));
        saveState(state);
        updateProgressUI();
        showToast('Прогресс вязания сброшен');
      });
    }

    // Кнопки печати / PDF
    document.querySelectorAll('[data-action="print-page"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        window.print();
      });
    });

    // Кнопка копирования ссылки на страницу
    const copyLinkBtn = document.getElementById('copy-link-btn');
    if (copyLinkBtn) {
      copyLinkBtn.addEventListener('click', async () => {
        const url = window.location.href;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          try {
            await navigator.clipboard.writeText(url);
            showToast('Ссылка на мастер-класс скопирована');
            return;
          } catch (err) {
            console.warn('[sakura-lamb] Ошибка копирования в буфер:', err);
          }
        }
        showToast('Скопируйте ссылку из адресной строки браузера');
      });
    }

    // =========================================================================
    // Плавающий счётчик рядов (Row Counter) с памятью по каждой детали
    // =========================================================================
    const counterToggle = document.getElementById('counter-toggle');
    const counterPanel = document.getElementById('counter-panel');
    const counterClose = document.getElementById('counter-close');
    const counterSelect = document.getElementById('counter-part-select');
    const counterNumEl = document.getElementById('counter-display-num');
    const counterToggleNumEl = document.getElementById('counter-toggle-num');
    const counterPlusBtn = document.getElementById('counter-plus');
    const counterMinusBtn = document.getElementById('counter-minus');
    const counterResetBtn = document.getElementById('counter-reset');

    function renderCounter() {
      const part = state.counterPart;
      const val = Number(state.counterValues[part] || 0);
      if (counterSelect) counterSelect.value = part;
      if (counterNumEl) counterNumEl.textContent = String(val);
      if (counterToggleNumEl) counterToggleNumEl.textContent = String(val);
    }

    function changeCounter(delta) {
      const part = state.counterPart;
      const current = Number(state.counterValues[part] || 0);
      const next = Math.max(0, current + delta);
      state.counterValues[part] = next;
      saveState(state);
      renderCounter();
      if (typeof navigator.vibrate === 'function') {
        navigator.vibrate(10);
      }
    }

    if (counterToggle && counterPanel) {
      counterToggle.addEventListener('click', () => {
        const isOpen = counterPanel.classList.toggle('is-open');
        counterToggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
      });
    }

    if (counterClose && counterPanel && counterToggle) {
      counterClose.addEventListener('click', () => {
        counterPanel.classList.remove('is-open');
        counterToggle.setAttribute('aria-expanded', 'false');
      });
    }

    if (counterSelect) {
      counterSelect.addEventListener('change', () => {
        state.counterPart = counterSelect.value;
        saveState(state);
        renderCounter();
      });
    }

    if (counterPlusBtn) {
      counterPlusBtn.addEventListener('click', () => changeCounter(1));
    }

    if (counterMinusBtn) {
      counterMinusBtn.addEventListener('click', () => changeCounter(-1));
    }

    if (counterResetBtn) {
      counterResetBtn.addEventListener('click', () => {
        state.counterValues[state.counterPart] = 0;
        saveState(state);
        renderCounter();
        showToast(`Счётчик для «${state.counterPart}» обнулён`);
      });
    }

    // Инициализация UI
    applyFilter(state.filter);
    updateProgressUI();
    renderCounter();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
