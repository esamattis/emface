# emface

Garmin watch face in Monkey C for the vívoactive 5, with a ring of electricity prices for the next 12 hours,
the temperature and gust of the nearest weather station, the forecast for today and tomorrow, and optionally the lock
and battery of your car. [What it looks like and how to read it](https://emface.esamatti.fi/)
(the page of the author's Worker, yours will have the same).

The face is meant to be compiled by yourself, with your own Worker on Cloudflare. It is not in the Garmin store.

## Supported watches

It is made for the **vívoactive 5**. These have the same round 390x390 AMOLED screen, and are supported on a best effort basis:
Approach S50, Approach S70 42mm, Descent G2, Descent Mk3 43mm and Mk3i 43mm, epix Pro (Gen 2) 42mm,
Forerunner 70, 165, 165 Music, 170, 170 Music and 570 42mm, MARQ (Gen 2) including Aviator, Venu 3S,
Venu 4 41mm and vívoactive 6.
They are tested only in the simulator, not on real watches. [AGENTS.md](AGENTS.md) tells how to build for them.

## Develop and deploy

These guides are also skills for coding agents:

1. [Set up the development environment](.agents/skills/setup-dev-env/SKILL.md)
2. [Deploy the Worker to Cloudflare](.agents/skills/deploy-worker/SKILL.md)
3. [Install the face on the watch](.agents/skills/deploy/SKILL.md)

[AGENTS.md](AGENTS.md) has the simulator, tests, and development workflow.

## How it works

The watch makes web requests through Garmin Connect on the phone, and only from a background process with 64 kB
of memory. The Cloudflare Worker in `worker/` shrinks the data for it and returns everything in one response, to save
battery.

- **Prices** are fetched daily at 14:15. If tomorrow's prices are not ready, the watch tries again after 5 minutes,
  and gradually less often, down to once an hour.
- **Weather, forecast and car** are fetched together, at most every 15 minutes. Garmin allows background fetches at
  most every 5 minutes.
- **A missed fetch** is scheduled again after 5 minutes. So is one that failed because the phone was away, once the
  phone is connected again.
- **Touch and hold the lower half** of the face to fetch the weather, forecast and car as soon as Garmin allows, and the
  prices if they are late or missing.

The Worker looks for the weather in up to eight of the nearest FMI and Digitraffic stations within 100 km. It returns the
closest reading from the past 40 minutes, or if there is none, the closest from the past hour.

The watch sends its exact location to your Worker, which does not store or log it.
Digitraffic does not receive it, and FMI gets it only rounded to about 10 km for the forecast, which covers the Nordic
countries.

## Access

Everything except the front page of the Worker needs a bearer token. The watch and the car have separate tokens, and the
Worker stores only their SHA-256 checksums. The token of the watch and the address of the Worker are compiled into the
face, so do not publish your builds.

## Car API

One request updates both the lock and the battery of the car. Send it from your own system, such as Home Assistant.
It works with any car, and is optional.

```bash
curl https://emface.your-subdomain.workers.dev/car \
    -H "Authorization: Bearer $(scripts/token.mts car)" \
    --json '{"battery": 72, "locked": true, "measuredAt": "2026-12-28T15:13:00+02:00"}'
```

| Field        | Required | Value                                                                  |
| ------------ | -------- | ---------------------------------------------------------------------- |
| `battery`    | yes      | Percent, a number from 0 to 100                                        |
| `locked`     | yes      | `true` or `false`                                                      |
| `measuredAt` | no       | When the car was measured. The time when the update arrives if left out |

`measuredAt` can be:

- ISO 8601 or RFC 3339, such as `2026-12-28T15:13:00Z` or `2026-12-28 15:13:00.123456+02:00`
- An email or HTTP date, such as `Mon, 28 Dec 2026 15:13:00 GMT`
- A Unix timestamp in seconds or milliseconds, as a number or a string

A datetime must have an offset, `Z`, `UTC` or `GMT`, because the Worker does not guess the time zone. The time may be at most
5 minutes in the future.

The response is 204 when saved, 400 if the data is not valid and 401 if the token is wrong.

The lock on the watch turns dark gray when `measuredAt` is over 35 minutes old. Send the real time of the measurement,
because otherwise an old state looks fresh when it is sent again.

Send an update when something changes, and also about every 15 minutes, so that a fresh lock does not turn dark. Only the
latest update is kept, and it is deleted two hours after it arrived, whatever its `measuredAt` is. After that the watch hides
the lock and the battery. The watch fetches about every 15 minutes, so the lock may have changed after that.

### Home Assistant

Change the address and the names of the sensor and the lock. In `secrets.yaml`, set `emface_car_authorization` to
`Bearer`, a space and the token from `scripts/token.mts car`. The `rest_command` sends the `payload` of the automation as JSON.

```yaml
rest_command:
  emface_car:
    url: https://emface.your-subdomain.workers.dev/car
    method: post
    headers:
      authorization: !secret emface_car_authorization
    content_type: application/json
    payload: "{{ payload | to_json }}"

automation:
  - alias: Send the car to emface
    triggers:
      - trigger: state
        entity_id: [sensor.car_battery, lock.car]
        to:
      - trigger: time_pattern
        minutes: /15
    conditions:
      - "{{ is_number(states('sensor.car_battery')) }}"
      - "{{ states('lock.car') not in ['unavailable', 'unknown'] }}"
    actions:
      - action: rest_command.emface_car
        data:
          payload:
            battery: "{{ states('sensor.car_battery') | float }}"
            locked: "{{ is_state('lock.car', 'locked') }}"
            measuredAt: "{{ states.lock.car.last_reported.isoformat() }}"
```

`last_reported` is when Home Assistant last got the state of the lock, even if it did not change. It may be later than
when the car itself reported it. Some integrations update it only when the state changes, which makes the lock dark most of the
time. If yours does, use a sensor that has the time of the last contact with the car, or leave `measuredAt` out.

## Data sources

- Prices: [porssisahko.net](https://porssisahko.net/api)
- Weather: [Finnish Meteorological Institute](https://en.ilmatieteenlaitos.fi/open-data) and
  [Fintraffic / digitraffic.fi](https://www.digitraffic.fi/en/)
- Forecast: the edited weather forecast of the [Finnish Meteorological Institute](https://en.ilmatieteenlaitos.fi/open-data)

All weather data is [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), and rounded or summarized for the watch.
