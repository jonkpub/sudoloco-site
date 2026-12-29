#!/bin/sh
# Private controller for the two disposable processes inside Unkernel. The
# real invitation and PairAck never leave Linux. The 3D phone scans a public
# label for this tab; only the host's decision can commit the candidate.
set -eu
export PATH=/usr/local/bin:/usr/bin:/bin:/sbin
umask 077
[ "$(id -u)" = 0 ] || exit 10
export SUDOLOCO_HOSTNAME=Unkernel SUDOLOCO_PREVIEW_PORT=39841
home=/run/rain-room
mkdir -p "$home"
cd "$home"
export SUDOLOCO_GUI_DIR="$home/confirm" SUDOLOCO_GUI_CONFIRM=1
req=confirm/pending_pair.json
reply=confirm/pending_pair_decision.json

pending() {
    [ -s "$req" ] && sed -n 's/.*"fingerprint":"\([0-9a-f]\{64\}\)".*/\1/p' "$req"
}
linked() {
    loco status | grep -Eq '^paired peers *: 1$' &&
    loco status | grep -Eq '^active_pairing *: false$'
}
case "${1:-}" in
    listen)
        exec loco serve >/dev/null 2>&1
        ;;
    card)
        # Protect a request while the user is comparing the two displays.
        [ ! -e "$req" ] && ! linked || exit 11
        loco qr --json >invite.next
        mv invite.next invite
        site_phone card <invite
        ;;
    request)
        [ ! -e "$req" ] && [ -s invite ] || exit 12
        # This build binds only lo. Wait for the daemon's readiness socket
        # before connecting the disposable peer on the guest's fixed port.
        for n in $(seq 1 50); do
            [ -S /run/sudoloco/agent.sock ] && break
            sleep 0.1
        done
        [ -S /run/sudoloco/agent.sock ] || exit 13
        : >phone
        site_phone "$SUDOLOCO_PREVIEW_PORT" <invite >phone 2>/dev/null || exit 14
        grep -qx 'Paired over iroh' phone && linked || exit 15
        rm -f invite phone
        echo paired
        ;;
    compare)
        for n in $(seq 1 120); do
            if [ -s phone ] && [ -s "$req" ]; then
                a=$(head -1 phone)
                b=$(pending || :)
                if [ "${#a}" = 64 ] && [ "${#b}" = 64 ]; then
                    # Never output raw handshakes or any field except the
                    # two fixed-format public comparison values.
                    printf '%s\n' "$a" | grep -Eq '^[a-f0-9]{64}$' || exit 16
                    printf '%s\n%s\n' "$a" "$b"
                    exit 0
                fi
            fi
            sleep 0.1
        done
        exit 17
        ;;
    accept|reject)
        IFS= read -r expected
        [ "${#expected}" = 64 ] && [ "$(pending)" = "$expected" ] || exit 18
        decision=false
        if [ "$1" = accept ]; then
            [ "$(head -1 phone)" = "$expected" ] || exit 19
            decision=true
        fi
        printf '{"fingerprint":"%s","approved":%s}\n' "$expected" "$decision" >decision
        mv decision "$reply"
        ;;
    linked)
        # Report the guest's existing armed state. Pairing never changes it.
        status=$(loco status)
        printf '%s\n' "$status" | grep -Eq '^paired peers *: 1$' || exit 21
        printf '%s\n' "$status" | grep -Eq '^active_pairing *: false$' || exit 22
        if printf '%s\n' "$status" | grep -Eq '^disarmed *: false$'; then
            echo 'paired armed'
        elif printf '%s\n' "$status" | grep -Eq '^disarmed *: true$'; then
            echo 'paired local'
        else
            exit 23
        fi
        ;;
    *) exit 20 ;;
esac
