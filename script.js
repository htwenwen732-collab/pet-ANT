(() => {
  'use strict';

  const CHECKLIST_STORAGE_KEY = 'bistro_preflight_checklist_v1';

  /* =========================================================================
     2.1 RWD 漢堡選單切換（含 aria-expanded 與無障礙關閉行為）
     ========================================================================= */
  const initMobileNav = () => {
    const toggleBtn = document.getElementById('nav-toggle');
    const primaryNav = document.getElementById('primary-nav');
    if (!toggleBtn || !primaryNav) return;

    const setMenuOpen = (isOpen) => {
      toggleBtn.setAttribute('aria-expanded', String(isOpen));
      toggleBtn.setAttribute('aria-label', isOpen ? '關閉導覽選單' : '開啟導覽選單');
      primaryNav.classList.toggle('is-open', isOpen);
    };

    toggleBtn.addEventListener('click', () => {
      const isExpanded = toggleBtn.getAttribute('aria-expanded') === 'true';
      setMenuOpen(!isExpanded);
    });

    // 點擊任一導覽連結或 CTA 時自動收合行動版選單
    primaryNav.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        setMenuOpen(false);
      });
    });

    // 按下 Esc 鍵關閉選單並將焦點返回按鈕
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && toggleBtn.getAttribute('aria-expanded') === 'true') {
        setMenuOpen(false);
        toggleBtn.focus();
      }
    });

    // 視窗放大超過平板斷點時重設漢堡狀態
    window.addEventListener('resize', () => {
      if (window.innerWidth > 768 && toggleBtn.getAttribute('aria-expanded') === 'true') {
        setMenuOpen(false);
      }
    });
  };

  /* =========================================================================
     2.3 出發前快速自我檢查清單（localStorage 狀態持久化）
     ========================================================================= */
  const initPreflightChecklist = () => {
    const checklistContainer = document.getElementById('preflight-checklist');
    const resetBtn = document.getElementById('checklist-reset');
    const progressBox = document.querySelector('.checklist-progress');
    const statusTextEl = document.getElementById('checklist-status-text');
    const countEl = document.getElementById('checklist-count');
    const progressBarEl = document.getElementById('checklist-progressbar');
    const progressFillEl = document.getElementById('checklist-progress-fill');

    if (!checklistContainer || !statusTextEl || !countEl || !progressBarEl || !progressFillEl) {
      return;
    }

    const checkboxes = Array.from(
      checklistContainer.querySelectorAll('input[type="checkbox"][data-check-id]')
    );

    const loadSavedState = () => {
      try {
        const raw = window.localStorage.getItem(CHECKLIST_STORAGE_KEY);
        if (!raw) return {};
        const parsed = JSON.parse(raw);
        return typeof parsed === 'object' && parsed !== null ? parsed : {};
      } catch {
        return {};
      }
    };

    const saveState = () => {
      const state = {};
      checkboxes.forEach((box) => {
        const id = box.dataset.checkId;
        if (id) state[id] = box.checked;
      });
      try {
        window.localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(state));
      } catch {
        // 忽略無痕模式或停用儲存空間時的例外
      }
    };

    const renderProgress = () => {
      const total = checkboxes.length;
      const checkedCount = checkboxes.filter((box) => box.checked).length;
      const percentage = total > 0 ? Math.round((checkedCount / total) * 100) : 0;

      countEl.textContent = `${checkedCount} / ${total}`;
      progressBarEl.setAttribute('aria-valuenow', String(checkedCount));
      progressFillEl.style.width = `${percentage}%`;

      if (checkedCount === total && total > 0) {
        statusTextEl.textContent = `準備完成 ${checkedCount}/${total}，歡迎隨時出發！`;
        if (progressBox) progressBox.classList.add('is-complete');
      } else {
        statusTextEl.textContent = `已完成 ${checkedCount}/${total} 項行前確認，出發前再檢查一下吧`;
        if (progressBox) progressBox.classList.remove('is-complete');
      }
    };

    const saved = loadSavedState();
    checkboxes.forEach((box) => {
      const id = box.dataset.checkId;
      if (id && typeof saved[id] === 'boolean') {
        box.checked = saved[id];
      }
      box.addEventListener('change', () => {
        saveState();
        renderProgress();
      });
    });

    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        checkboxes.forEach((box) => {
          box.checked = false;
        });
        saveState();
        renderProgress();
      });
    }

    renderProgress();
  };

  /* =========================================================================
     2.4 人寵雙菜單分類篩選（即時切換 + aria-pressed 更新）
     ========================================================================= */
  const initMenuFilter = () => {
    const filterButtons = Array.from(document.querySelectorAll('.filter-tab[data-category]'));
    const menuCards = Array.from(document.querySelectorAll('#menu-grid .menu-card[data-category]'));
    const resultStatusEl = document.getElementById('menu-result-status');

    if (filterButtons.length === 0 || menuCards.length === 0) return;

    const categoryLabels = {
      all: '全部',
      brunch: '飼主早午餐',
      drinks: '特調飲品',
      'pet-meals': '毛孩手作鮮食',
      'pet-treats': '毛孩生日點心'
    };

    const applyFilter = (category) => {
      let visibleCount = 0;

      menuCards.forEach((card) => {
        const matches = category === 'all' || card.dataset.category === category;
        card.hidden = !matches;
        if (matches) visibleCount += 1;
      });

      filterButtons.forEach((btn) => {
        const isActive = btn.dataset.category === category;
        btn.classList.toggle('active', isActive);
        btn.setAttribute('aria-pressed', String(isActive));
      });

      if (resultStatusEl) {
        const label = categoryLabels[category] || '已篩選';
        resultStatusEl.textContent =
          category === 'all'
            ? `目前顯示全部 ${visibleCount} 道精選餐點`
            : `「${label}」分類共 ${visibleCount} 道餐點`;
      }
    };

    filterButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetCategory = btn.dataset.category || 'all';
        applyFilter(targetCategory);
      });
    });
  };

  /* =========================================================================
     2.6 模擬預約表單驗證與安全摘要渲染（僅使用 textContent 防範 DOM XSS）
     ========================================================================= */
  const initBookingForm = () => {
    const form = document.getElementById('booking-form');
    const summaryCard = document.getElementById('booking-summary');
    const copyBtn = document.getElementById('copy-booking-btn');
    const editBtn = document.getElementById('edit-booking-btn');
    const copyFeedbackEl = document.getElementById('copy-feedback');

    const dateInput = document.getElementById('booking-date');
    if (dateInput) {
      const now = new Date();
      const yyyy = now.getFullYear();
      const mm = String(now.getMonth() + 1).padStart(2, '0');
      const dd = String(now.getDate()).padStart(2, '0');
      dateInput.min = `${yyyy}-${mm}-${dd}`;
    }

    if (!form || !summaryCard) return;

    const fields = {
      contactName: {
        el: document.getElementById('contact-name'),
        errEl: document.getElementById('error-contact-name'),
        validate: (val) => (val.trim().length > 0 ? '' : '請輸入聯絡人稱呼')
      },
      contactInfo: {
        el: document.getElementById('contact-info'),
        errEl: document.getElementById('error-contact-info'),
        validate: (val) => (val.trim().length >= 3 ? '' : '請輸入聯絡電話或 LINE ID（至少 3 個字元）')
      },
      bookingDate: {
        el: document.getElementById('booking-date'),
        errEl: document.getElementById('error-booking-date'),
        validate: (val) => (val.trim().length > 0 ? '' : '請選擇預計用餐日期')
      },
      bookingTime: {
        el: document.getElementById('booking-time'),
        errEl: document.getElementById('error-booking-time'),
        validate: (val) => (val.trim().length > 0 ? '' : '請選擇預計用餐時段')
      },
      adultCount: {
        el: document.getElementById('adult-count'),
        errEl: document.getElementById('error-adult-count'),
        validate: (val) => {
          const num = Number(val);
          return Number.isInteger(num) && num >= 1 && num <= 12
            ? ''
            : '大人人數請填寫 1 至 12 位';
        }
      },
      petCount: {
        el: document.getElementById('pet-count'),
        errEl: document.getElementById('error-pet-count'),
        validate: (val) => {
          const num = Number(val);
          return Number.isInteger(num) && num >= 0 && num <= 6
            ? ''
            : '同行毛孩數量請填寫 0 至 6 隻';
        }
      },
      petSize: {
        el: document.getElementById('pet-size'),
        errEl: document.getElementById('error-pet-size'),
        validate: (val) => (val.trim().length > 0 ? '' : '請選擇毛孩體型／種類')
      },
      seatZone: {
        el: document.getElementById('seat-zone'),
        errEl: document.getElementById('error-seat-zone'),
        validate: (val) => (val.trim().length > 0 ? '' : '請選擇希望座位區')
      }
    };

    const setFieldError = (fieldObj, message) => {
      if (!fieldObj.el || !fieldObj.errEl) return;
      const wrapper = fieldObj.el.closest('.form-field');
      fieldObj.errEl.textContent = message;
      fieldObj.el.setAttribute('aria-invalid', message ? 'true' : 'false');
      if (wrapper) {
        wrapper.classList.toggle('has-error', Boolean(message));
      }
    };

    // 即時清除使用者已修正欄位的錯誤提示
    Object.values(fields).forEach((fieldObj) => {
      if (!fieldObj.el) return;
      const eventName = fieldObj.el.tagName === 'SELECT' ? 'change' : 'input';
      fieldObj.el.addEventListener(eventName, () => {
        const err = fieldObj.validate(fieldObj.el.value);
        if (!err) {
          setFieldError(fieldObj, '');
        }
      });
    });

    const summaryNodes = {
      name: document.getElementById('sum-name'),
      contact: document.getElementById('sum-contact'),
      datetime: document.getElementById('sum-datetime'),
      party: document.getElementById('sum-party'),
      zone: document.getElementById('sum-zone'),
      notes: document.getElementById('sum-notes')
    };

    let latestPlainSummaryText = '';

    form.addEventListener('submit', (event) => {
      event.preventDefault();

      let firstInvalidEl = null;
      let isValid = true;

      Object.values(fields).forEach((fieldObj) => {
        if (!fieldObj.el) return;
        const message = fieldObj.validate(fieldObj.el.value);
        setFieldError(fieldObj, message);
        if (message) {
          isValid = false;
          if (!firstInvalidEl) firstInvalidEl = fieldObj.el;
        }
      });

      if (!isValid) {
        summaryCard.hidden = true;
        if (firstInvalidEl) firstInvalidEl.focus();
        return;
      }

      const notesEl = document.getElementById('booking-notes');
      const nameVal = fields.contactName.el.value.trim();
      const contactVal = fields.contactInfo.el.value.trim();
      const dateVal = fields.bookingDate.el.value.trim();
      const timeVal = fields.bookingTime.el.value.trim();
      const adultVal = fields.adultCount.el.value.trim();
      const petCountVal = fields.petCount.el.value.trim();
      const petSizeVal = fields.petSize.el.value.trim();
      const seatZoneVal = fields.seatZone.el.value.trim();
      const notesVal = notesEl && notesEl.value.trim() ? notesEl.value.trim() : '無特殊備註';

      const datetimeText = `${dateVal}｜${timeVal}`;
      const partyText = `大人 ${adultVal} 位、毛孩 ${petCountVal} 隻（${petSizeVal}）`;

      // 資安規範：所有動態文字一律以 textContent 寫入，禁止拼接 innerHTML
      if (summaryNodes.name) summaryNodes.name.textContent = nameVal;
      if (summaryNodes.contact) summaryNodes.contact.textContent = contactVal;
      if (summaryNodes.datetime) summaryNodes.datetime.textContent = datetimeText;
      if (summaryNodes.party) summaryNodes.party.textContent = partyText;
      if (summaryNodes.zone) summaryNodes.zone.textContent = seatZoneVal;
      if (summaryNodes.notes) summaryNodes.notes.textContent = notesVal;

      latestPlainSummaryText = [
        '【毛孩食光 Bistro 預約需求】',
        `聯絡人：${nameVal}`,
        `聯絡方式：${contactVal}`,
        `預計時段：${datetimeText}`,
        `同行人數與毛孩：${partyText}`,
        `希望座位區：${seatZoneVal}`,
        `特殊備註：${notesVal}`
      ].join('\n');

      if (copyFeedbackEl) copyFeedbackEl.textContent = '';
      summaryCard.hidden = false;
      summaryCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });

    if (copyBtn) {
      copyBtn.addEventListener('click', async () => {
        if (!latestPlainSummaryText) return;
        try {
          await navigator.clipboard.writeText(latestPlainSummaryText);
          if (copyFeedbackEl) {
            copyFeedbackEl.textContent = '已複製預約訊息！歡迎貼至官方 LINE 傳送給店員。';
          }
        } catch {
          if (copyFeedbackEl) {
            copyFeedbackEl.textContent = '瀏覽器未允許自動複製，請手動選取上方摘要文字複製。';
          }
        }
      });
    }

    if (editBtn) {
      editBtn.addEventListener('click', () => {
        summaryCard.hidden = true;
        if (fields.contactName.el) fields.contactName.el.focus();
      });
    }
  };

  document.addEventListener('DOMContentLoaded', () => {
    initMobileNav();
    initPreflightChecklist();
    initMenuFilter();
    initBookingForm();
  });
})();
