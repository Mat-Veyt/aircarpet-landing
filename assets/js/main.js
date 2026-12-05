/* =========================================================
   КОВЁР-САМОЛЁТ — landing interactions
   Vanilla JS, no dependencies.
   ========================================================= */

(function () {
  "use strict";

  var root = document.documentElement;
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  var mobileQuery = window.matchMedia("(max-width: 1080px)");

  var header = document.querySelector("[data-header]");
  var progressBar = document.querySelector(".scroll-progress span");
  var burger = document.querySelector("[data-menu-toggle]");
  var mobileMenu = document.querySelector("[data-mobile-menu]");
  var body = document.body;

  root.classList.add("has-js");

  /* ---------------------------------------------------------
     Mobile menu
     --------------------------------------------------------- */

  function setMenu(open, returnFocus) {
    if (!burger || !mobileMenu) return;

    burger.classList.toggle("is-open", open);
    burger.setAttribute("aria-expanded", open ? "true" : "false");
    burger.setAttribute("aria-label", open ? "Закрыть меню" : "Открыть меню");
    mobileMenu.classList.toggle("is-open", open);
    body.classList.toggle("menu-open", open);

    if (open) {
      var firstLink = mobileMenu.querySelector("a");
      if (firstLink) {
        window.setTimeout(function () {
          firstLink.focus({ preventScroll: true });
        }, 80);
      }
    } else if (returnFocus) {
      burger.focus({ preventScroll: true });
    }
  }

  if (burger && mobileMenu) {
    burger.addEventListener("click", function () {
      setMenu(!mobileMenu.classList.contains("is-open"), false);
    });

    mobileMenu.addEventListener("click", function (event) {
      if (event.target.closest("a")) {
        setMenu(false, false);
      }
    });

    document.addEventListener("click", function (event) {
      if (!mobileMenu.classList.contains("is-open")) return;
      if (mobileMenu.contains(event.target) || burger.contains(event.target)) return;
      setMenu(false, false);
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && mobileMenu.classList.contains("is-open")) {
        setMenu(false, true);
      }
    });

    var onBreakpointChange = function () {
      if (!mobileQuery.matches) setMenu(false, false);
    };

    if (typeof mobileQuery.addEventListener === "function") {
      mobileQuery.addEventListener("change", onBreakpointChange);
    } else if (typeof mobileQuery.addListener === "function") {
      mobileQuery.addListener(onBreakpointChange);
    }
  }

  /* ---------------------------------------------------------
     Header state + scroll progress + parallax
     --------------------------------------------------------- */

  var parallaxItems = Array.prototype.slice.call(
    document.querySelectorAll("[data-parallax]")
  );
  var ticking = false;

  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }

  function updateParallax() {
    var allowed = !reduceMotion.matches && window.innerWidth > 760;
    var viewportCenter = window.innerHeight / 2;

    parallaxItems.forEach(function (item) {
      if (!allowed) {
        item.style.transform = "";
        item.style.willChange = "";
        return;
      }

      var rect = item.getBoundingClientRect();
      var speed = parseFloat(item.getAttribute("data-parallax")) || 0.05;
      var distance = viewportCenter - (rect.top + rect.height / 2);
      var shift = clamp(distance * speed, -42, 42);

      item.style.transform = "translate3d(0, " + shift.toFixed(2) + "px, 0)";
      item.style.willChange = "transform";
    });
  }

  function updateOnScroll() {
    var scrollTop = window.pageYOffset || root.scrollTop;

    if (header) {
      header.classList.toggle("is-scrolled", scrollTop > 10);
    }

    if (progressBar) {
      var height = document.documentElement.scrollHeight - window.innerHeight;
      var progress = height > 0 ? (scrollTop / height) * 100 : 0;
      progressBar.style.width = clamp(progress, 0, 100) + "%";
    }

    updateParallax();
    ticking = false;
  }

  function requestUpdate() {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(updateOnScroll);
    }
  }

  window.addEventListener("scroll", requestUpdate, { passive: true });
  window.addEventListener("resize", requestUpdate, { passive: true });
  window.addEventListener("load", requestUpdate);

  if (typeof reduceMotion.addEventListener === "function") {
    reduceMotion.addEventListener("change", requestUpdate);
  }

  updateOnScroll();

  /* ---------------------------------------------------------
     Reveal on scroll
     --------------------------------------------------------- */

  var revealItems = Array.prototype.slice.call(
    document.querySelectorAll("[data-reveal]")
  );

  revealItems.forEach(function (item) {
    var parent = item.parentElement;
    if (!parent) return;

    var siblings = Array.prototype.filter.call(
      parent.children,
      function (child) {
        return child.hasAttribute("data-reveal");
      }
    );

    var index = siblings.indexOf(item);
    if (index > 0) {
      item.style.setProperty(
        "--reveal-delay",
        Math.min(index * 80, 320) + "ms"
      );
    }
  });

  if ("IntersectionObserver" in window && !reduceMotion.matches) {
    var revealObserver = new IntersectionObserver(
      function (entries, observer) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
    );

    revealItems.forEach(function (item) {
      revealObserver.observe(item);
    });
  } else {
    revealItems.forEach(function (item) {
      item.classList.add("is-visible");
    });
  }

  /* ---------------------------------------------------------
     Counters
     --------------------------------------------------------- */

  var counters = Array.prototype.slice.call(
    document.querySelectorAll("[data-count]")
  );

  function animateCounter(element) {
    var target = parseInt(element.getAttribute("data-count"), 10);
    var suffix = element.getAttribute("data-suffix") || "";

    if (isNaN(target) || target === 0) {
      element.textContent = "0" + suffix;
      return;
    }

    if (reduceMotion.matches) {
      element.textContent = target + suffix;
      return;
    }

    var duration = 1300;
    var started = null;

    function frame(timestamp) {
      if (started === null) started = timestamp;
      var progress = Math.min((timestamp - started) / duration, 1);
      var eased = 1 - Math.pow(1 - progress, 3);
      var value = Math.round(target * eased);

      element.textContent = value + suffix;

      if (progress < 1) {
        window.requestAnimationFrame(frame);
      }
    }

    element.textContent = "0" + suffix;
    window.requestAnimationFrame(frame);
  }

  if ("IntersectionObserver" in window) {
    var counterObserver = new IntersectionObserver(
      function (entries, observer) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          animateCounter(entry.target);
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.6 }
    );

    counters.forEach(function (counter) {
      counterObserver.observe(counter);
    });
  }

  /* ---------------------------------------------------------
     Form → Google Sheets (Google Apps Script Web App)
     --------------------------------------------------------- */

  var FORM_CONFIG = {
    // Вставьте сюда URL веб-приложения Google Apps Script:
    // Развернуть → Новое развёртывание → Веб-приложение → «Все».
    // Пример: "https://script.google.com/macros/s/AKfy.../exec"
    // Пока строка пустая, форма работает в демо-режиме.
    endpoint: "https://script.google.com/macros/s/AKfycbxGTgfXANhu1uuWFOAwufgqxAUd0GgmY0TK3-1Soz3K8CPpWK_L1dcClPbEmYPGry8t/exec",
    maxFileSize: 10 * 1024 * 1024,
    maxImageSide: 1600,
    jpegQuality: 0.82,
    requestTimeout: 45000
  };

  var form = document.querySelector("[data-form]");
  var fileInput = document.querySelector("[data-file-input]");
  var fileName = document.querySelector("[data-file-name]");
  var uploadLabel = document.querySelector("[data-upload]");
  var successBox = document.querySelector("[data-form-success]");
  var successText = document.querySelector("[data-form-success-text]");
  var resetButton = document.querySelector("[data-form-reset]");
  var errorBox = document.querySelector("[data-form-error]");
  var errorText = document.querySelector("[data-form-error-text]");
  var submitButton = document.querySelector("[data-form-submit]");
  var submitText = document.querySelector("[data-form-submit-text]");
  var fileDefaultText = fileName ? fileName.textContent : "";
  var submitDefaultText = submitText ? submitText.textContent : "";
  var isSending = false;

  function clearFile() {
    if (!fileInput) return;
    fileInput.value = "";
    if (uploadLabel) uploadLabel.classList.remove("has-file");
    if (fileName) fileName.textContent = fileDefaultText;
  }

  function showError(message) {
    if (errorText && message) errorText.textContent = message;
    if (errorBox) errorBox.removeAttribute("hidden");
  }

  function hideError() {
    if (errorBox) errorBox.setAttribute("hidden", "");
  }

  function setSending(sending) {
    isSending = sending;
    if (!submitButton) return;

    submitButton.disabled = sending;
    if (sending) {
      submitButton.setAttribute("aria-busy", "true");
    } else {
      submitButton.removeAttribute("aria-busy");
    }

    if (submitText) {
      submitText.textContent = sending ? "Отправляем заявку…" : submitDefaultText;
    }
  }

  function formatSize(bytes) {
    if (bytes >= 1024 * 1024) {
      return (bytes / (1024 * 1024)).toFixed(1).replace(".", ",") + " МБ";
    }
    return Math.max(1, Math.round(bytes / 1024)) + " КБ";
  }

  function validateFile(file) {
    if (!file) return "";

    if (file.type && !/^image\//i.test(file.type)) {
      return "Можно прикрепить только изображение: JPG, PNG или HEIC.";
    }

    if (file.size > FORM_CONFIG.maxFileSize) {
      return "Файл больше 10 МБ. Пожалуйста, выберите фото поменьше или отправьте заявку без него.";
    }

    return "";
  }

  function readAsDataUrl(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();

      reader.onload = function () {
        resolve(String(reader.result || ""));
      };
      reader.onerror = function () {
        reject(reader.error || new Error("Не удалось прочитать файл"));
      };

      reader.readAsDataURL(file);
    });
  }

  function loadImage(dataUrl) {
    return new Promise(function (resolve, reject) {
      var image = new Image();

      image.onload = function () {
        resolve(image);
      };
      image.onerror = function () {
        reject(new Error("Не удалось открыть изображение"));
      };

      image.src = dataUrl;
    });
  }

  // Сжимаем фото на клиенте, чтобы заявка уходила быстро,
  // а Google Apps Script не упирался в лимиты размера запроса.
  function compressImage(file) {
    if (file.type && /hei[cf]/i.test(file.type)) {
      return readAsDataUrl(file);
    }

    return readAsDataUrl(file).then(function (dataUrl) {
      if (!/^image\//i.test(file.type || "")) return dataUrl;

      return loadImage(dataUrl)
        .then(function (image) {
          var maxSide = FORM_CONFIG.maxImageSide;
          var largestSide = Math.max(image.width || 0, image.height || 0);
          var scale = largestSide > maxSide ? maxSide / largestSide : 1;

          if (scale === 1 && file.size <= 900 * 1024) return dataUrl;

          var canvas = document.createElement("canvas");
          canvas.width = Math.max(1, Math.round((image.width || 1) * scale));
          canvas.height = Math.max(1, Math.round((image.height || 1) * scale));

          var context = canvas.getContext("2d");
          if (!context) return dataUrl;

          context.drawImage(image, 0, 0, canvas.width, canvas.height);

          try {
            return canvas.toDataURL("image/jpeg", FORM_CONFIG.jpegQuality);
          } catch (error) {
            return dataUrl;
          }
        })
        .catch(function () {
          // HEIC/нестандартный формат: отправляем как есть.
          return dataUrl;
        });
    });
  }

  function buildPayload(file) {
    var nameField = form.querySelector("input[name='name']");
    var phoneField = form.querySelector("input[name='phone']");
    var payload = {
      name: nameField ? nameField.value.trim() : "",
      phone: phoneField ? phoneField.value.trim() : "",
      photoName: "",
      photoType: "",
      photoBase64: "",
      consent: true,
      source: window.location.href,
      sentAt: new Date().toISOString()
    };

    if (!file) return Promise.resolve(payload);

    return compressImage(file).then(function (dataUrl) {
      var parts = dataUrl.split(",");
      var header = parts[0] || "";
      var mimeMatch = header.match(/data:([^;]+)/i);

      payload.photoName = file.name || "photo";
      payload.photoType = (mimeMatch && mimeMatch[1]) || file.type || "image/jpeg";
      payload.photoBase64 = parts[1] || "";

      return payload;
    });
  }

  function requestWithTimeout(url, options) {
    var controller =
      typeof AbortController === "function" ? new AbortController() : null;
    var timer = null;

    if (controller) {
      options.signal = controller.signal;
      timer = window.setTimeout(function () {
        controller.abort();
      }, FORM_CONFIG.requestTimeout);
    }

    return fetch(url, options).then(
      function (response) {
        if (timer) window.clearTimeout(timer);
        return response;
      },
      function (error) {
        if (timer) window.clearTimeout(timer);
        throw error;
      }
    );
  }

  function postToSheets(payload) {
    var body = JSON.stringify(payload);

    return requestWithTimeout(FORM_CONFIG.endpoint, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: body,
      redirect: "follow"
    })
      .then(function (response) {
        return response.text().then(function (text) {
          var data = null;

          try {
            data = text ? JSON.parse(text) : null;
          } catch (error) {
            data = null;
          }

          if (!response.ok) {
            var httpError = new Error("Сервер ответил " + response.status);
            httpError.isHttp = true;
            throw httpError;
          }

          if (data && data.ok === false) {
            var apiError = new Error(data.error || "Сервер отклонил заявку");
            apiError.isHttp = true;
            throw apiError;
          }

          return data || { ok: true };
        });
      })
      .catch(function (error) {
        if (error && (error.name === "AbortError" || error.isHttp)) throw error;

        // Google Apps Script иногда отвечает без CORS-заголовков.
        // Повторяем «непрозрачным» запросом: данные дойдут, ответ не прочитать.
        return requestWithTimeout(FORM_CONFIG.endpoint, {
          method: "POST",
          mode: "no-cors",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: body
        }).then(function () {
          return { ok: true, opaque: true };
        });
      });
  }

  function showSuccess(isDemo) {
    form.classList.add("is-sent");
    if (successBox) successBox.removeAttribute("hidden");

    if (successText) {
      successText.textContent = isDemo
        ? "Это демо-режим: укажите URL Google Apps Script в assets/js/main.js — и заявки начнут приходить в таблицу."
        : "Менеджер перезвонит в течение 3 минут и назовёт точную стоимость.";
    }

    if (resetButton) {
      window.requestAnimationFrame(function () {
        resetButton.focus({ preventScroll: true });
      });
    }

    if (successBox && typeof successBox.scrollIntoView === "function") {
      if (window.innerWidth < 760) {
        successBox.scrollIntoView({
          behavior: reduceMotion.matches ? "auto" : "smooth",
          block: "center",
        });
      }
    }
  }

  if (fileInput) {
    fileInput.addEventListener("change", function () {
      var file = fileInput.files && fileInput.files[0];

      if (!file) {
        clearFile();
        return;
      }

      var fileError = validateFile(file);
      if (fileError) {
        clearFile();
        showError(fileError);
        return;
      }

      hideError();
      if (uploadLabel) uploadLabel.classList.add("has-file");
      if (fileName) fileName.textContent = file.name + " · " + formatSize(file.size);
    });
  }

  if (form) {
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      if (isSending) return;

      hideError();

      if (typeof form.checkValidity === "function" && !form.checkValidity()) {
        if (typeof form.reportValidity === "function") form.reportValidity();
        return;
      }

      // Фото необязательно: проверяем файл, только если его выбрали.
      var file = fileInput && fileInput.files ? fileInput.files[0] : null;
      var fileError = validateFile(file);
      if (fileError) {
        showError(fileError);
        if (uploadLabel && typeof uploadLabel.scrollIntoView === "function") {
          uploadLabel.scrollIntoView({
            behavior: reduceMotion.matches ? "auto" : "smooth",
            block: "center",
          });
        }
        return;
      }

      if (!FORM_CONFIG.endpoint) {
        showSuccess(true);
        if (window.console && console.warn) {
          console.warn(
            "[form] Демо-режим: укажите FORM_CONFIG.endpoint в assets/js/main.js, чтобы отправлять заявки в Google Таблицу."
          );
        }
        return;
      }

      setSending(true);

      buildPayload(file)
        .then(function (payload) {
          return postToSheets(payload);
        })
        .then(function () {
          setSending(false);
          showSuccess(false);
        })
        .catch(function (error) {
          setSending(false);

          if (error && error.name === "AbortError") {
            showError(
              "Сервер долго не отвечает. Проверьте интернет и попробуйте ещё раз."
            );
            return;
          }

          if (window.console && console.error) console.error("[form]", error);

          showError(
            "Не удалось отправить заявку. Попробуйте ещё раз или позвоните нам."
          );
        });
    });

    if (resetButton) {
      resetButton.addEventListener("click", function () {
        form.classList.remove("is-sent");
        if (successBox) successBox.setAttribute("hidden", "");
        hideError();
        form.reset();
        clearFile();
        setSending(false);

        var firstField = form.querySelector("input[name='name']");
        if (firstField) firstField.focus({ preventScroll: true });
      });
    }
  }
})();
