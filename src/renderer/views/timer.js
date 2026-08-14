window.AgencyPushViews = window.AgencyPushViews || {};

window.AgencyPushViews.timer = function timerView(root, props) {
  root.innerHTML = '';

  const wrap = document.createElement('section');
  wrap.className = 'view view-timer';

  const back = document.createElement('button');
  back.type = 'button';
  back.className = 'btn-text back';
  back.textContent = '← Tasks';
  back.addEventListener('click', () => {
    props.onBack();
  });

  const projectName = document.createElement('p');
  projectName.className = 'project-label';
  projectName.textContent = props.project.name;

  const taskName = document.createElement('h1');
  taskName.textContent = props.task.name;

  const elapsed = document.createElement('p');
  elapsed.className = 'elapsed';
  elapsed.textContent = window.AgencyPushFormat.formatDuration(0);

  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'btn-primary btn-timer';
  toggle.textContent = 'Start timer';

  const status = document.createElement('p');
  status.className = 'status';
  status.hidden = true;

  const totals = document.createElement('dl');
  totals.className = 'totals';
  totals.innerHTML =
    '<div><dt>Today</dt><dd id="total-today">—</dd></div>' +
    '<div><dt>This week</dt><dd id="total-week">—</dd></div>';

  wrap.append(back, projectName, taskName, elapsed, toggle, status, totals);
  root.appendChild(wrap);

  function formatDuration(totalSeconds) {
    return window.AgencyPushFormat.formatDuration(totalSeconds);
  }

  function setStatus(message, isError) {
    if (!message) {
      status.hidden = true;
      status.textContent = '';
      return;
    }
    status.hidden = false;
    status.textContent = message;
    status.classList.toggle('error', Boolean(isError));
  }

  async function refreshTotals() {
    try {
      const result = await props.loadTotals();
      const today = document.getElementById('total-today');
      const week = document.getElementById('total-week');
      if (today) {
        today.textContent = formatDuration(result.todaySeconds);
      }
      if (week) {
        week.textContent = formatDuration(result.weekSeconds);
      }
    } catch (err) {
      console.error('Failed to load time totals', { err });
    }
  }

  function paintElapsed() {
    const running = props.getTimer();
    if (!running || running.taskId !== props.task.id) {
      elapsed.textContent = formatDuration(0);
      toggle.textContent = 'Start timer';
      toggle.classList.remove('is-running');
      return;
    }
    const seconds = (Date.now() - running.startedAtMs) / 1000;
    elapsed.textContent = formatDuration(seconds);
    toggle.textContent = 'Stop timer';
    toggle.classList.add('is-running');
  }

  let tick = setInterval(paintElapsed, 250);
  paintElapsed();
  refreshTotals();

  toggle.addEventListener('click', async () => {
    const running = props.getTimer();
    toggle.disabled = true;
    try {
      if (running && running.taskId === props.task.id) {
        setStatus('Saving…', false);
        await props.onStop();
        setStatus('Saved.', false);
        await refreshTotals();
      } else {
        setStatus('', false);
        await props.onStart(props.task);
      }
      paintElapsed();
    } catch (err) {
      console.error('Timer start/stop failed', { err });
      setStatus(err && err.message ? err.message : 'Could not update timer', true);
    } finally {
      toggle.disabled = false;
    }
  });

  return function cleanup() {
    clearInterval(tick);
    tick = null;
  };
};
