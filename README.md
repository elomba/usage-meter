# usage-meter

A Claude Code mod that draws a one-line band above the prompt with context fill, 5-hour and 7-day rate-limit usage (subscription logins) and session cost. It turns yellow at 80% and toasts at 90%. `/usage-meter` hides or shows the band.

## Install

At the prompt of a terminal session:

```
/plugin install usage-meter --marketplace elomba/usage-meter
```

From a shell:

```
claude plugin install usage-meter --marketplace elomba/usage-meter
```

The repository is private: the machine needs a git credential for github.com (an SSH key, or `gh auth login` then `gh auth setup-git`).
