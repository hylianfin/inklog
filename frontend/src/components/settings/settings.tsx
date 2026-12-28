"use client"

import * as React from "react"

import { FailedCard, Loading, LogInCard } from "@/components/page-states"
import { AccountForms } from "@/components/settings/account-forms"
import { Activity } from "@/components/settings/activity"
import { ApiKeySettings } from "@/components/settings/api-keys"
import { DeleteAccount } from "@/components/settings/delete-account"
import { ImportBattles } from "@/components/settings/import-battles"
import { Logins } from "@/components/settings/logins"
import { PrivacySwitch } from "@/components/settings/privacy-switch"
import { ProfileForm } from "@/components/settings/profile-form"
import { SettingsSection } from "@/components/settings/settings-section"
import { useMe } from "@/hooks/use-api"
import type { Me } from "@/lib/api"

export function Settings() {
  const { me, error, retry } = useMe()

  if (me) return <Sections me={me} />
  if (me === null) {
    return <LogInCard description="Your settings are part of your account." />
  }
  if (error) return <FailedCard error={error} onRetry={retry} />
  return <Loading />
}

function Sections({ me }: { me: Me }) {
  // The browser looked for the section in the link before it was there.
  React.useEffect(() => {
    document.getElementById(window.location.hash.slice(1))?.scrollIntoView()
  }, [])

  return (
    <div className="grid min-w-0 gap-3 md:gap-4">
      <SettingsSection id="profile" title="Profile">
        <ProfileForm me={me} />
      </SettingsSection>
      <SettingsSection id="account" title="Login">
        <AccountForms me={me} />
      </SettingsSection>
      <SettingsSection
        id="logins"
        title="Where you’re logged in"
        description="Log out anything you don’t recognise, then change your password."
      >
        <Logins />
      </SettingsSection>
      <SettingsSection
        id="activity"
        title="Recent activity"
        description="What happened to your account in the last 90 days. Only you and Inklog’s admins can see it."
      >
        <Activity />
      </SettingsSection>
      <SettingsSection id="privacy" title="Privacy">
        <PrivacySwitch me={me} />
      </SettingsSection>
      <SettingsSection
        id="import"
        title="Import from stat.ink"
        description="Bring your Splatoon 3 battles with you. Ones already on Inklog are skipped."
      >
        <ImportBattles />
      </SettingsSection>
      <SettingsSection
        id="keys"
        title="API key"
        description="Uploader apps use it to send your battles to Inklog. It can’t log in or change your account."
      >
        <ApiKeySettings />
      </SettingsSection>
      <SettingsSection
        id="delete"
        title="Delete account"
        description="Removes your profile and every battle you’ve logged."
      >
        <DeleteAccount me={me} />
      </SettingsSection>
    </div>
  )
}
